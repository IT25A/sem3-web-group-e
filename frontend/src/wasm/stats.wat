;; SchulKompass WebAssembly Analytics & Monte-Carlo Engine (MVP 1.0)
;;
;; Speicherlayout (1 Page = 64 KiB):
;;   0    .. 1023  : Eingabe-Array von i32 Klassengrößen (max. 256 Klassen)
;;   1024 .. 1071  : Ausgabepuffer für Kennzahlen
;;     1024 (f64)  : mean (Durchschnittliche Klassengröße)
;;     1032 (f64)  : stdDev (Standardabweichung der Klassengrößen)
;;     1040 (i32)  : min (Kleinste Klassengröße)
;;     1044 (i32)  : max (Größte Klassengröße)
;;     1048 (i32)  : giniPermille (Gini-Koeffizient in Promille 0..1000)
;;     1056 (i32)  : expectedDailyAbsentCentis (Erwartete Ausfälle/Tag * 100)
;;     1060 (i32)  : criticalDayPermille (Anteil kritischer Tage < 80% Anwesenheit in Promille)
;;     1064 (i32)  : maxObservedAbsent (Maximal beobachtete tägliche Ausfälle)
;;     1068 (i32)  : criticalPeriodPermille (Anteil Perioden mit >= 1 kritischem Tag in Promille)
;;   2048 .. 65535 : Histogramm der täglichen Ausfallzahlen (i32 je Index 0..totalStudents)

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

  ;; Deterministische Monte-Carlo-Simulation für tägliche Ausfälle über mehrere Unterrichtstage.
  ;; Verwendet xorshift32-PRNG, schreibt Histogramm ab Offset 2048 und Kennzahlen ab Offset 1056.
  ;; Rückgabewert: 95.-Perzentil (p95) der täglichen Ausfallzahl.
  (func (export "simulateAttendanceRisk")
    (param $totalStudents i32)
    (param $absencePermille i32)
    (param $schoolDays i32)
    (param $runs i32)
    (param $seed i32)
    (result i32)
    (local $rng i32)
    (local $r i32)
    (local $d i32)
    (local $s i32)
    (local $absent i32)
    (local $maxObs i32)
    (local $totalAbsent f64)
    (local $critDays i32)
    (local $critPeriods i32)
    (local $periodHadCrit i32)
    (local $totalDays i32)
    (local $histAddr i32)
    (local $cum i32)
    (local $threshold i32)
    (local $p95 i32)
    (local $i i32)

    ;; Clamping der Eingaben
    (if (i32.le_s (local.get $totalStudents) (i32.const 0))
      (then
        (i32.store (i32.const 1056) (i32.const 0))
        (i32.store (i32.const 1060) (i32.const 0))
        (i32.store (i32.const 1064) (i32.const 0))
        (i32.store (i32.const 1068) (i32.const 0))
        (return (i32.const 0))
      )
    )
    (if (i32.gt_s (local.get $totalStudents) (i32.const 10000))
      (then (local.set $totalStudents (i32.const 10000)))
    )
    (if (i32.lt_s (local.get $absencePermille) (i32.const 0))
      (then (local.set $absencePermille (i32.const 0)))
    )
    (if (i32.gt_s (local.get $absencePermille) (i32.const 1000))
      (then (local.set $absencePermille (i32.const 1000)))
    )
    (if (i32.lt_s (local.get $schoolDays) (i32.const 1))
      (then (local.set $schoolDays (i32.const 1)))
    )
    (if (i32.gt_s (local.get $schoolDays) (i32.const 60))
      (then (local.set $schoolDays (i32.const 60)))
    )
    (if (i32.lt_s (local.get $runs) (i32.const 1))
      (then (local.set $runs (i32.const 1)))
    )
    (if (i32.gt_s (local.get $runs) (i32.const 10000))
      (then (local.set $runs (i32.const 10000)))
    )

    ;; Histogramm [0..totalStudents] ab Offset 2048 auf 0 setzen
    (local.set $i (i32.const 0))
    (loop $zeroHist
      (i32.store (i32.add (i32.const 2048) (i32.mul (local.get $i) (i32.const 4))) (i32.const 0))
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br_if $zeroHist (i32.le_s (local.get $i) (local.get $totalStudents)))
    )

    ;; Seed initialisieren (xorshift32 darf nie 0 sein)
    (local.set $rng (local.get $seed))
    (if (i32.eq (local.get $rng) (i32.const 0))
      (then (local.set $rng (i32.const -1831433054))) ;; 2463534242 unsigned
    )

    (local.set $maxObs (i32.const 0))
    (local.set $totalAbsent (f64.const 0))
    (local.set $critDays (i32.const 0))
    (local.set $critPeriods (i32.const 0))
    (local.set $r (i32.const 0))

    ;; Äußere Schleife: Simulationsläufe (runs)
    (loop $runLoop
      (local.set $periodHadCrit (i32.const 0))
      (local.set $d (i32.const 0))

      ;; Mittlere Schleife: Unterrichtstage (schoolDays)
      (loop $dayLoop
        (local.set $absent (i32.const 0))
        (local.set $s (i32.const 0))

        ;; Innere Schleife: Bernoulli-Trial je Schüler
        (loop $studentLoop
          ;; xorshift32
          (local.set $rng (i32.xor (local.get $rng) (i32.shl (local.get $rng) (i32.const 13))))
          (local.set $rng (i32.xor (local.get $rng) (i32.shr_u (local.get $rng) (i32.const 17))))
          (local.set $rng (i32.xor (local.get $rng) (i32.shl (local.get $rng) (i32.const 5))))

          (if (i32.lt_u (i32.rem_u (local.get $rng) (i32.const 1000)) (local.get $absencePermille))
            (then (local.set $absent (i32.add (local.get $absent) (i32.const 1))))
          )
          (local.set $s (i32.add (local.get $s) (i32.const 1)))
          (br_if $studentLoop (i32.lt_s (local.get $s) (local.get $totalStudents)))
        )

        ;; Histogramm aktualisieren
        (local.set $histAddr (i32.add (i32.const 2048) (i32.mul (local.get $absent) (i32.const 4))))
        (i32.store (local.get $histAddr) (i32.add (i32.load (local.get $histAddr)) (i32.const 1)))

        (local.set $totalAbsent
          (f64.add (local.get $totalAbsent) (f64.convert_i32_s (local.get $absent)))
        )
        (if (i32.gt_s (local.get $absent) (local.get $maxObs))
          (then (local.set $maxObs (local.get $absent)))
        )

        ;; Kritischer Tag: Anwesenheit < 80% <=> (totalStudents - absent) * 100 < totalStudents * 80
        (if
          (i32.lt_s
            (i32.mul (i32.sub (local.get $totalStudents) (local.get $absent)) (i32.const 100))
            (i32.mul (local.get $totalStudents) (i32.const 80))
          )
          (then
            (local.set $critDays (i32.add (local.get $critDays) (i32.const 1)))
            (local.set $periodHadCrit (i32.const 1))
          )
        )

        (local.set $d (i32.add (local.get $d) (i32.const 1)))
        (br_if $dayLoop (i32.lt_s (local.get $d) (local.get $schoolDays)))
      )

      (if (local.get $periodHadCrit)
        (then (local.set $critPeriods (i32.add (local.get $critPeriods) (i32.const 1))))
      )

      (local.set $r (i32.add (local.get $r) (i32.const 1)))
      (br_if $runLoop (i32.lt_s (local.get $r) (local.get $runs)))
    )

    ;; 95%-Perzentil aus Histogramm berechnen: threshold = ceil(totalDays * 0.95)
    (local.set $totalDays (i32.mul (local.get $runs) (local.get $schoolDays)))
    (local.set $threshold
      (i32.div_s
        (i32.add (i32.mul (local.get $totalDays) (i32.const 95)) (i32.const 99))
        (i32.const 100)
      )
    )
    (local.set $cum (i32.const 0))
    (local.set $p95 (local.get $maxObs))
    (local.set $i (i32.const 0))
    (block $foundP95
      (loop $findP95
        (local.set $cum
          (i32.add
            (local.get $cum)
            (i32.load (i32.add (i32.const 2048) (i32.mul (local.get $i) (i32.const 4))))
          )
        )
        (if (i32.ge_s (local.get $cum) (local.get $threshold))
          (then
            (local.set $p95 (local.get $i))
            (br $foundP95)
          )
        )
        (local.set $i (i32.add (local.get $i) (i32.const 1)))
        (br_if $findP95 (i32.le_s (local.get $i) (local.get $totalStudents)))
      )
    )

    ;; Ausgabepuffer ab Offset 1056 befüllen
    ;; expectedDailyAbsentCentis = floor((totalAbsent * 100) / totalDays + 0.5)
    (i32.store
      (i32.const 1056)
      (i32.trunc_f64_s
        (f64.floor
          (f64.add
            (f64.div
              (f64.mul (local.get $totalAbsent) (f64.const 100))
              (f64.convert_i32_s (local.get $totalDays))
            )
            (f64.const 0.5)
          )
        )
      )
    )
    ;; criticalDayPermille = round((critDays * 1000) / totalDays)
    (i32.store
      (i32.const 1060)
      (i32.div_s
        (i32.add
          (i32.mul (local.get $critDays) (i32.const 1000))
          (i32.div_s (local.get $totalDays) (i32.const 2))
        )
        (local.get $totalDays)
      )
    )
    (i32.store (i32.const 1064) (local.get $maxObs))
    ;; criticalPeriodPermille = round((critPeriods * 1000) / runs)
    (i32.store
      (i32.const 1068)
      (i32.div_s
        (i32.add
          (i32.mul (local.get $critPeriods) (i32.const 1000))
          (i32.div_s (local.get $runs) (i32.const 2))
        )
        (local.get $runs)
      )
    )

    (local.get $p95)
  )
)
