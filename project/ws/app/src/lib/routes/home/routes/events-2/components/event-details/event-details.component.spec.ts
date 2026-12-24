import { ComponentFixture, TestBed } from '@angular/core/testing'

import { NO_ERRORS_SCHEMA } from '@angular/core'
import { commonTestingProviders, stubPipes } from '@test/helpers/testing-providers'
import { EventsService } from '../../services/events.service'
import { EventDetailsComponent } from './event-details.component'

describe('EventDetailsComponent', () => {
  let component: EventDetailsComponent
  let fixture: ComponentFixture<EventDetailsComponent>

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [EventDetailsComponent, ...stubPipes()],
      providers: [...commonTestingProviders()],
      // Shallow smoke test: child components in the template are not declared here.
      schemas: [NO_ERRORS_SCHEMA],
    })
    fixture = TestBed.createComponent(EventDetailsComponent)
    component = fixture.componentInstance
    // applyFormRulesBasedOnStatus reads endDateTime and status off this input without
    // guarding, so it has to be bound before the first change detection.
    component.eventDetailsData = { status: 'Draft', endDateTime: '' }
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  describe('speaker name field', () => {
    const speakers = () => component.preEventForm.get('selectedSpeaker')?.value

    it('renders the speakers in a mat-chip-grid, not the removed mat-chip-list', () => {
      // Angular Material 20 has no mat-chip-list: with it, mat-form-field finds no
      // control and throws "Cannot read properties of undefined (reading 'controlType')".
      component.preEventForm.get('speakerType')?.setValue('others')
      fixture.detectChanges()

      const el: HTMLElement = fixture.nativeElement
      expect(el.querySelector('mat-chip-grid#event-details-speaker-name')).toBeTruthy()
      expect(el.querySelector('mat-chip-list')).toBeNull()
    })

    it('renders one mat-chip-row per selected speaker', () => {
      component.preEventForm.patchValue({
        speakerType: 'others',
        selectedSpeaker: [{ name: 'Kamlesh', email: '', id: '' }, { name: 'Asha', email: '', id: '' }],
      })
      fixture.detectChanges()

      const rows = fixture.nativeElement.querySelectorAll('mat-chip-row')
      expect(rows.length).toBe(2)
      expect(rows[0].textContent).toContain('Kamlesh')
    })

    it('adds a trimmed speaker name from the input and clears the input', () => {
      const chipInput = { clear: jest.fn() }
      component.addSpeakerFromInput({ chipInput, value: '  Kamlesh  ' })

      expect(speakers()).toEqual([{ name: 'Kamlesh', email: '', id: '' }])
      expect(chipInput.clear).toHaveBeenCalled()
    })

    it('keeps earlier speakers when adding another', () => {
      component.addSpeakerFromInput({ value: 'Kamlesh' })
      component.addSpeakerFromInput({ value: 'Asha' })

      expect(speakers().map((s: any) => s.name)).toEqual(['Kamlesh', 'Asha'])
    })

    it('ignores an empty or blank value', () => {
      const existing = [{ name: 'Kamlesh', email: '', id: '' }]
      component.preEventForm.patchValue({ selectedSpeaker: existing })
      const chipInput = { clear: jest.fn() }
      component.addSpeakerFromInput({ chipInput, value: '   ' })
      component.addSpeakerFromInput({})

      expect(speakers()).toEqual(existing)
      expect(chipInput.clear).toHaveBeenCalled()
    })

    it('removes only the matching speaker', () => {
      component.preEventForm.patchValue({
        selectedSpeaker: [{ name: 'Kamlesh', email: '', id: '' }, { name: 'Asha', email: '', id: '' }],
      })

      component.removeSpeaker({ name: 'Kamlesh', email: '', id: '' })

      expect(speakers()).toEqual([{ name: 'Asha', email: '', id: '' }])
    })
  })

  describe('onSpeakerTypeChange', () => {
    let eventSvc: EventsService

    beforeEach(() => {
      eventSvc = TestBed.inject(EventsService)
    })

    it('enables manual entry and clears speakers for "others"', () => {
      component.preEventForm.patchValue({ selectedSpeaker: [{ name: 'Old', email: '', id: '' }] })
      component.isSpeakerDisabled = true

      component.onSpeakerTypeChange({ value: 'others' })

      expect(component.isSpeakerDisabled).toBe(false)
      expect(component.preEventForm.get('selectedSpeaker')?.value).toEqual([])
    })

    it('loads the course creators for "courseCreator"', () => {
      const creators = [{ name: 'Creator', email: 'c@x.com', id: '1' }]
      jest.spyOn(eventSvc, 'getCourseDetails').mockReturnValue({ creatorContacts: JSON.stringify(creators) } as any)

      component.onSpeakerTypeChange({ value: 'courseCreator' })

      expect(component.isSpeakerDisabled).toBe(true)
      expect(component.preEventForm.get('selectedSpeaker')?.value).toEqual(creators)
    })

    it('resets the type and warns when no course is selected', () => {
      jest.spyOn(eventSvc, 'getCourseDetails').mockReturnValue({} as any)
      const snackSpy = jest.spyOn((component as any).matSnackBar, 'open').mockReturnValue(undefined as any)

      component.onSpeakerTypeChange({ value: 'courseCreator' })

      expect(component.preEventForm.get('speakerType')?.value).toBe('')
      expect(snackSpy).toHaveBeenCalledWith('Please select a course to fetch course creators')
    })
  })
})
