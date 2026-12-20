import { beforeAll } from 'vitest'

// jsdom implementiert window.scrollTo nicht (der Router ruft es bei jeder Navigation auf).
beforeAll(() => {
  window.scrollTo = () => {}
})
