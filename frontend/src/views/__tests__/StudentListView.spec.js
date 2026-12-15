import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import StudentListView from '../StudentListView.vue'

const RouterLinkStub = { template: '<a><slot /></a>' }
const mountView = () =>
  mount(StudentListView, { global: { stubs: { RouterLink: RouterLinkStub } } })

describe('StudentListView', () => {
  it('zeigt die Schüler aus der API', async () => {
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('Apo Red')
  })

  it('filtert nach Name', async () => {
    const wrapper = mountView()
    await flushPromises()
    await wrapper.find('input').setValue('messi')
    await flushPromises()
    expect(wrapper.text()).toContain('Lionel Messi')
    expect(wrapper.text()).not.toContain('Apo Red')
  })
})
