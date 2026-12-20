;; SchulKompass WebAssembly Analytics Engine (MVP 1.0)
;;
;; Speicherlayout (1 Page = 64 KiB):
;;   0    .. 1023  : Eingabe-Array von i32 Klassengrößen (max. 256 Klassen)
;;   1024 .. 1051  : Ausgabepuffer für Kennzahlen
;;     1024 (f64)  : mean (Durchschnittliche Klassengröße)
;;     1032 (f64)  : stdDev (Standardabweichung der Klassengrößen)
;;     1040 (i32)  : min (Kleinste Klassengröße)
;;     1044 (i32)  : max (Größte Klassengröße)
;;     1048 (i32)  : giniPermille (Gini-Koeffizient in Promille 0..1000)

(module
  (memory (export "memory") 1)

  ;; Berechnet die gerundete Anwesenheitsquote in Promille (0..1000).
  (func (export "computeAttendancePermille") (param $present i32) (param $total i32) (result i32)
    (if (result i32) (i32.le_s (local.get $total) (i32.const 0))
      (then (i32.const 0))
      (else
        (if (result i32) (i32.le_s (local.get $present) (i32.const 0))
          (then (i32.const 0))
          (else
            (if (result i32) (i32.ge_s (local.get $present) (local.get $total))
              (then (i32.const 1000))
              (else
                ;; (present * 1000 + total / 2) / total
                (i32.div_s
                  (i32.add
                    (i32.mul (local.get $present) (i32.const 1000))
                    (i32.div_s (local.get $total) (i32.const 2))
                  )
                  (local.get $total)
                )
              )
            )
          )
        )
      )
    )
  )

  ;; Berechnet Mittelwert, Standardabweichung, Min, Max und Gini-Koeffizient (Promille)
  ;; für `count` i32-Klassengrößen ab Byte-Offset 0. Schreibt Ergebnisse ab Offset 1024.
  (func (export "computeClassStats") (param $count i32) (result f64)
    (local $i i32)
    (local $j i32)
    (local $val i32)
    (local $valJ i32)
    (local $sum i32)
    (local $min i32)
    (local $max i32)
    (local $mean f64)
    (local $diff f64)
    (local $sqSum f64)
    (local $stdDev f64)
    (local $absDiffSum f64)
    (local $gini i32)

    ;; Edge case: count <= 0
    (if (i32.le_s (local.get $count) (i32.const 0))
      (then
        (f64.store (i32.const 1024) (f64.const 0))
        (f64.store (i32.const 1032) (f64.const 0))
        (i32.store (i32.const 1040) (i32.const 0))
        (i32.store (i32.const 1044) (i32.const 0))
        (i32.store (i32.const 1048) (i32.const 0))
        (return (f64.const 0))
      )
    )

    ;; Clamp auf max. 256 Klassen (1024 Bytes)
    (if (i32.gt_s (local.get $count) (i32.const 256))
      (then (local.set $count (i32.const 256)))
    )

    (local.set $val (i32.load (i32.const 0)))
    (local.set $min (local.get $val))
    (local.set $max (local.get $val))
    (local.set $sum (i32.const 0))
    (local.set $i (i32.const 0))

    ;; Pass 1: Summe, Min, Max
    (loop $pass1
      (local.set $val (i32.load (i32.mul (local.get $i) (i32.const 4))))
      (local.set $sum (i32.add (local.get $sum) (local.get $val)))
      (if (i32.lt_s (local.get $val) (local.get $min))
        (then (local.set $min (local.get $val)))
      )
      (if (i32.gt_s (local.get $val) (local.get $max))
        (then (local.set $max (local.get $val)))
      )
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br_if $pass1 (i32.lt_s (local.get $i) (local.get $count)))
    )

    (local.set $mean
      (f64.div
        (f64.convert_i32_s (local.get $sum))
        (f64.convert_i32_s (local.get $count))
      )
    )

    ;; Pass 2: Varianz + paarweise Differenzen für Gini
    (local.set $sqSum (f64.const 0))
    (local.set $absDiffSum (f64.const 0))
    (local.set $i (i32.const 0))
    (loop $outer
      (local.set $val (i32.load (i32.mul (local.get $i) (i32.const 4))))
      (local.set $diff (f64.sub (f64.convert_i32_s (local.get $val)) (local.get $mean)))
      (local.set $sqSum (f64.add (local.get $sqSum) (f64.mul (local.get $diff) (local.get $diff))))

      (local.set $j (i32.const 0))
      (loop $inner
        (local.set $valJ (i32.load (i32.mul (local.get $j) (i32.const 4))))
        (local.set $absDiffSum
          (f64.add
            (local.get $absDiffSum)
            (f64.abs (f64.convert_i32_s (i32.sub (local.get $val) (local.get $valJ))))
          )
        )
        (local.set $j (i32.add (local.get $j) (i32.const 1)))
        (br_if $inner (i32.lt_s (local.get $j) (local.get $count)))
      )

      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br_if $outer (i32.lt_s (local.get $i) (local.get $count)))
    )

    (local.set $stdDev
      (f64.sqrt (f64.div (local.get $sqSum) (f64.convert_i32_s (local.get $count))))
    )

    (if (i32.le_s (local.get $sum) (i32.const 0))
      (then (local.set $gini (i32.const 0)))
      (else
        ;; giniPermille = floor(absDiffSum / (2 * count * sum) * 1000 + 0.5)
        (local.set $gini
          (i32.trunc_f64_s
            (f64.floor
              (f64.add
                (f64.mul
                  (f64.div
                    (local.get $absDiffSum)
                    (f64.mul
                      (f64.const 2)
                      (f64.mul
                        (f64.convert_i32_s (local.get $count))
                        (f64.convert_i32_s (local.get $sum))
                      )
                    )
                  )
                  (f64.const 1000)
                )
                (f64.const 0.5)
              )
            )
          )
        )
      )
    )

    (f64.store (i32.const 1024) (local.get $mean))
    (f64.store (i32.const 1032) (local.get $stdDev))
    (i32.store (i32.const 1040) (local.get $min))
    (i32.store (i32.const 1044) (local.get $max))
    (i32.store (i32.const 1048) (local.get $gini))
    (local.get $mean)
  )
)
