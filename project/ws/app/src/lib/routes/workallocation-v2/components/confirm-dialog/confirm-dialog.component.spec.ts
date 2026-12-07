import { ComponentFixture, TestBed } from '@angular/core/testing'
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog'
import { NO_ERRORS_SCHEMA } from '@angular/core'
import '@angular/localize/init'
import { commonTestingProviders, stubPipes } from '@test/helpers/testing-providers'
import { ConfirmDialogComponent } from './confirm-dialog.component'

describe('ConfirmDialogComponent', () => {
  let component: ConfirmDialogComponent
  let fixture: ComponentFixture<ConfirmDialogComponent>
  const dialogRef = { close: jest.fn() }
  const data = {
    isCertificateConfirmation: true,
    message: 'Certificate message',
    message2: 'Please confirm to proceed.',
    secondaryAction: 'Cancel',
    primaryAction: 'Proceed',
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [ConfirmDialogComponent, ...stubPipes()],
      providers: [
        ...commonTestingProviders(),
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
      ],
      // Shallow test: child components in the template are not declared here.
      schemas: [NO_ERRORS_SCHEMA],
    })
    fixture = TestBed.createComponent(ConfirmDialogComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
    dialogRef.close.mockClear()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('keeps the injected certificate confirmation data available to the dialog', () => {
    expect(component.dialgData).toBe(data)
    expect(component.dialgData.isCertificateConfirmation).toBe(true)
  })

  it('renders the certificate-specific native actions', () => {
    expect(fixture.nativeElement.querySelector('.certificate-warning-icon').textContent.trim()).toBe('error_outline')
    expect(fixture.nativeElement.querySelector('.certificate-proceed-button').textContent.trim()).toBe('Proceed')
    expect(fixture.nativeElement.querySelector('.certificate-cancel-button').textContent.trim()).toBe('Cancel')
    expect(fixture.nativeElement.querySelector('.certificate-option-name').textContent.trim())
      .toBe('"Event with Certificate"')
  })

  it('closes with confirmed only from Proceed', () => {
    fixture.nativeElement.querySelector('.certificate-proceed-button').click()
    expect(dialogRef.close).toHaveBeenCalledWith('confirmed')
  })

  it('closes without confirmation from Cancel', () => {
    fixture.nativeElement.querySelector('.certificate-cancel-button').click()
    expect(dialogRef.close).toHaveBeenCalledWith(false)
  })
})
