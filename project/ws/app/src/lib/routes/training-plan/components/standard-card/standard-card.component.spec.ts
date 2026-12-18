import { ChangeDetectorRef, NO_ERRORS_SCHEMA, Pipe, PipeTransform } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { CommonModule } from '@angular/common'
import { TrainingPlanDataSharingService } from '../../services/training-plan-data-share.service'
import { StandardCardComponent } from './standard-card.component'

@Pipe({ name: 'pipeDurationTransform', standalone: false })
class MockDurationPipe implements PipeTransform {
    transform(value: any) { return value }
}

@Pipe({ name: 'pipePublicURL', standalone: false })
class MockPublicUrlPipe implements PipeTransform {
    transform(value: any) { return value }
}

describe('StandardCardComponent', () => {
    let component: StandardCardComponent

    const tpdsSvc: Partial<TrainingPlanDataSharingService> = {}
    const changeDetectorRef: Partial<ChangeDetectorRef> = {}

    beforeAll(() => {
        component = new StandardCardComponent(
            tpdsSvc as TrainingPlanDataSharingService,
            changeDetectorRef as ChangeDetectorRef
        )
    })

    beforeEach(() => {
        jest.clearAllMocks()
        jest.resetAllMocks()
    })

    it('should create a instance of component', () => {
        expect(component).toBeTruthy()
    })

    describe('retired content', () => {
        let fixture: ComponentFixture<StandardCardComponent>
        let planSvc: TrainingPlanDataSharingService

        const live = { identifier: 'live', name: 'live course', status: 'Live' }
        const retired = { identifier: 'retired', name: 'retired course', status: 'Retired' }

        beforeEach(async () => {
            await TestBed.configureTestingModule({
                imports: [CommonModule],
                declarations: [StandardCardComponent, MockDurationPipe, MockPublicUrlPipe],
                schemas: [NO_ERRORS_SCHEMA],
            }).compileComponents()
            planSvc = TestBed.inject(TrainingPlanDataSharingService)
            fixture = TestBed.createComponent(StandardCardComponent)
        })

        const render = (contentData: any[], inputs: Partial<StandardCardComponent> = {}): HTMLElement[] => {
            Object.assign(fixture.componentInstance, { contentData, ...inputs })
            fixture.detectChanges()
            return Array.from(fixture.nativeElement.querySelectorAll('mat-card'))
        }

        it('should show the badge and the overlay on retired content', () => {
            const [card] = render([retired])

            expect(card.classList).toContain('retired-card')
            expect(card.querySelector('.retired-overlay .retired-badge')?.textContent).toBe('Retired')
            expect(card.querySelector('.title-text')?.textContent).toContain('Retired Course')
        })

        it('should not show the badge or the overlay on live content', () => {
            const [card] = render([live])

            expect(card.classList).not.toContain('retired-card')
            expect(card.querySelector('.retired-overlay')).toBeNull()
            expect(card.querySelector('.retired-badge')).toBeNull()
        })

        it('should render content without a status as before', () => {
            const cards = render([{ identifier: 'a' }, { identifier: 'b', status: null }, { identifier: 'c', status: '' }, null])

            expect(cards.length).toBe(4)
            expect(fixture.nativeElement.querySelector('.retired-overlay')).toBeNull()
        })

        it('should mark only the retired cards of a mixed list', () => {
            const cards = render([live, retired, { ...live, identifier: 'live2' }])

            expect(cards.map(card => !!card.querySelector('.retired-overlay'))).toEqual([false, true, false])
        })

        it('should disable the selection of retired content only', () => {
            const cards = render([live, retired])

            expect(cards.map(card => (card.querySelector('mat-checkbox') as any).disabled)).toEqual([false, true])
        })

        it('should still select and unselect live content', () => {
            const [card] = render([live])
            const checkbox = card.querySelector('mat-checkbox') as HTMLElement

            checkbox.dispatchEvent(Object.assign(new Event('change'), { checked: true }))
            expect(planSvc.getContentIdentifiers()).toEqual(['live'])

            checkbox.dispatchEvent(Object.assign(new Event('change'), { checked: false }))
            expect(planSvc.getContentIdentifiers()).toEqual([])
        })

        it('should keep retired content on the plan until it is removed with the delete button', () => {
            planSvc.addContentToPlan('live')
            planSvc.addContentToPlan('retired', true)
            const cards = render([live, retired], { checkboxVisibility: false, showDeleteFlag: true })
            expect(planSvc.getContentIdentifiers()).toEqual(['live', 'retired'])

            const removeButton = cards[1].querySelector('.card-cross-btn') as HTMLElement
            removeButton.click()

            expect(planSvc.getContentIdentifiers()).toEqual(['live'])
        })
    })
})
