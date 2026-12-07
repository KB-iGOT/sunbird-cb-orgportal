import { of, Subject, throwError } from 'rxjs'
import { FileProgressComponent } from '../../users-view/file-progress/file-progress.component'
import { VerifyOtpComponent } from '../../users-view/verify-otp/verify-otp.component'
import { UserBulkTransferComponent } from './user-bulk-transfer.component'

describe('UserBulkTransferComponent', () => {
  let component: UserBulkTransferComponent
  let fileService: any
  let matSnackBar: any
  let router: any
  let dialog: any
  let usersService: any
  let orgHieService: any
  let dialogRef: any
  let resendOTP$: Subject<any>
  let otpVerified$: Subject<any>
  let fileDialogInstance: any

  const userProfile: any = { email: 'user@test.com', mobile: '9999999999' }
  const listResponse: any = {
    result: {
      content: [
        { fileName: 'old.xlsx', dateCreatedOn: '2024-01-01T00:00:00Z' },
        { fileName: 'new.xlsx', dateCreatedOn: '2024-06-01T00:00:00Z' },
      ],
    },
  }

  beforeEach(() => {
    jest.clearAllMocks()
    resendOTP$ = new Subject<any>()
    otpVerified$ = new Subject<any>()
    fileDialogInstance = { close: jest.fn() }
    dialogRef = { componentInstance: { resendOTP: resendOTP$, otpVerified: otpVerified$ } }

    fileService = {
      statusOfBulkUserTransfer: jest.fn().mockReturnValue(of(listResponse)),
      downloadSampleBulkUserTransferFile: jest.fn(),
      validateFile: jest.fn().mockReturnValue(true),
      uploadBulkUserTransfer: jest.fn().mockReturnValue(of({})),
    }
    matSnackBar = { open: jest.fn() }
    router = {
      snapshot: {
        data: { configService: { userProfileV2: userProfile } },
        parent: {
          data: {
            configService: {
              unMappedUser: { rootOrg: { rootOrgId: 'parentRootOrg' } },
              userProfileV2: userProfile,
            },
          },
        },
      },
    }
    dialog = {
      open: jest.fn().mockImplementation((comp: any) => (comp === VerifyOtpComponent ? dialogRef : fileDialogInstance)),
    }
    usersService = { sendOtp: jest.fn().mockReturnValue(of({})) }
    orgHieService = {
      getOrgData: jest.fn().mockReturnValue({ rootOrgId: 'org1' }),
      getParentOrgData: jest.fn().mockReturnValue({ id: 'parent1', orgHierarchyFrameworkStatus: 'Completed' }),
    }

    component = new UserBulkTransferComponent(
      fileService as any,
      matSnackBar as any,
      router as any,
      dialog as any,
      usersService as any,
      orgHieService as any,
    )
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  describe('ngOnInit', () => {
    it('should read root org and profile from the parent route when no org is selected', () => {
      component.ngOnInit()
      expect(component.rootOrgId).toBe('parentRootOrg')
      expect(component.userProfile).toEqual(userProfile)
      expect(component.completeOrgData).toBeUndefined()
      expect(orgHieService.getOrgData).not.toHaveBeenCalled()
      expect(fileService.statusOfBulkUserTransfer).toHaveBeenCalledWith(undefined)
    })

    it('should use the selected org data and the org hierarchy service when an org is selected', () => {
      component.selectedOrgData = { roleId: 'role1' }
      component.ngOnInit()
      expect(component.rootOrgId).toBe('role1')
      expect(component.userProfile).toEqual(userProfile)
      expect(component.completeOrgData).toEqual({ rootOrgId: 'org1' })
      expect(component.parentOrgData).toEqual({ id: 'parent1', orgHierarchyFrameworkStatus: 'Completed' })
      expect(fileService.statusOfBulkUserTransfer).toHaveBeenCalledWith('org1')
    })
  })

  it('ngAfterViewInit should set lastIndex to the first size option', () => {
    component.ngAfterViewInit()
    expect(component.lastIndex).toBe(10)
  })

  it('onChangePage should compute start and last index', () => {
    component.onChangePage({ pageIndex: 2, pageSize: 10, length: 50 } as any)
    expect(component.startIndex).toBe(20)
    expect(component.lastIndex).toBe(30)
  })

  it('handleChangePage should update page size, start and last index', () => {
    component.handleChangePage({ pageIndex: 1, pageSize: 20, length: 50 } as any)
    expect(component.pageSize).toBe(20)
    expect(component.startIndex).toBe(20)
    expect(component.lastIndex).toBe(40)
  })

  describe('getBulkStatusList', () => {
    it('should sort the list by newest first', () => {
      component.getBulkStatusList()
      expect(component.lastUploadList.map((item: any) => item.fileName)).toEqual(['new.xlsx', 'old.xlsx'])
    })

    it('should show a snackbar on a failed request', () => {
      fileService.statusOfBulkUserTransfer.mockReturnValue(throwError(() => ({ ok: false })))
      component.getBulkStatusList()
      expect(matSnackBar.open).toHaveBeenCalledWith('Unable to get Bulk status list')
    })

    it('should not show a snackbar when the error is ok', () => {
      fileService.statusOfBulkUserTransfer.mockReturnValue(throwError(() => ({ ok: true })))
      component.getBulkStatusList()
      expect(matSnackBar.open).not.toHaveBeenCalled()
    })
  })

  it('showFileUploadProgress should open the progress dialog', () => {
    component.showFileUploadProgress()
    expect(dialog.open).toHaveBeenCalledWith(FileProgressComponent, {
      data: {},
      disableClose: true,
      panelClass: 'progress-modal',
    })
    expect(component.fileUploadDialogInstance).toBe(fileDialogInstance)
  })

  it('handleDownloadFile should open the result file in a new tab', () => {
    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
    component.handleDownloadFile({ fileName: 'result.xlsx' })
    expect(openSpy).toHaveBeenCalledWith('/apis/proxies/v8/user/v1/org-migration/bulk-upload/result/result.xlsx', '_blank')
    openSpy.mockRestore()
  })

  describe('handleDownloadSampleFile', () => {
    it('should download the sample file when the parent framework is completed', () => {
      component.parentOrgData = { id: 'parent1', orgHierarchyFrameworkStatus: 'COMPLETED' }
      component.handleDownloadSampleFile()
      expect(fileService.downloadSampleBulkUserTransferFile).toHaveBeenCalledWith('orgUserBulkTransferSample.xlsx', 'parent1')
      expect(matSnackBar.open).not.toHaveBeenCalled()
    })

    it('should show a snackbar when the parent framework is not completed', () => {
      component.parentOrgData = { id: 'parent1', orgHierarchyFrameworkStatus: 'pending' }
      component.handleDownloadSampleFile()
      expect(fileService.downloadSampleBulkUserTransferFile).not.toHaveBeenCalled()
      expect(matSnackBar.open).toHaveBeenCalledWith(
        'Please complete the framework setup of parent organisation to download the sample file')
    })

    it('should show a snackbar when there is no parent org data', () => {
      component.parentOrgData = undefined
      component.handleDownloadSampleFile()
      expect(matSnackBar.open).toHaveBeenCalled()
    })
  })

  it('handleFileClick should clear the input value', () => {
    const event: any = { target: { value: 'file.xlsx' } }
    component.handleFileClick(event)
    expect(event.target.value).toBe('')
  })

  describe('sendOTP', () => {
    it('should send the OTP to the email when the profile has one', () => {
      const spy = jest.spyOn(component, 'generateAndVerifyOTP').mockImplementation(() => undefined)
      component.userProfile = { email: 'a@b.com', mobile: '123' }
      component.sendOTP()
      expect(spy).toHaveBeenCalledWith('email')
    })

    it('should send the OTP to the phone when the profile has no email', () => {
      const spy = jest.spyOn(component, 'generateAndVerifyOTP').mockImplementation(() => undefined)
      component.userProfile = { mobile: '123' }
      component.sendOTP()
      expect(spy).toHaveBeenCalledWith('phone')
    })
  })

  describe('generateAndVerifyOTP', () => {
    beforeEach(() => {
      component.userProfile = { email: 'a@b.com', mobile: '123' }
    })

    it('should send an email OTP and open the verify dialog', () => {
      const verifySpy = jest.spyOn(component, 'verifyOTP').mockImplementation(() => undefined)
      component.generateAndVerifyOTP('email')
      expect(usersService.sendOtp).toHaveBeenCalledWith('a@b.com', 'email')
      expect(matSnackBar.open).toHaveBeenCalledWith('An OTP has been sent to your Email address, (Valid for 15 min\'s)')
      expect(verifySpy).toHaveBeenCalledWith('email')
    })

    it('should send a phone OTP and not open the dialog on resend', () => {
      const verifySpy = jest.spyOn(component, 'verifyOTP').mockImplementation(() => undefined)
      component.generateAndVerifyOTP('phone', 'resend')
      expect(usersService.sendOtp).toHaveBeenCalledWith('123', 'phone')
      expect(matSnackBar.open).toHaveBeenCalledWith('An OTP has been sent to your Mobile number, (Valid for 15 min\'s)')
      expect(verifySpy).not.toHaveBeenCalled()
    })

    it('should show the server error message when sending fails', () => {
      usersService.sendOtp.mockReturnValue(throwError(() => ({ ok: false, error: { params: { errmsg: 'Server error' } } })))
      component.generateAndVerifyOTP('email')
      expect(matSnackBar.open).toHaveBeenCalledWith('Server error')
    })

    it('should show a default error message when the server sends none', () => {
      usersService.sendOtp.mockReturnValue(throwError(() => ({ ok: false })))
      component.generateAndVerifyOTP('phone')
      expect(matSnackBar.open).toHaveBeenCalledWith('Unable to send OTP to your phone, please try again later!')
    })

    it('should not show a message when the error is ok', () => {
      usersService.sendOtp.mockReturnValue(throwError(() => ({ ok: true })))
      component.generateAndVerifyOTP('phone')
      expect(matSnackBar.open).not.toHaveBeenCalled()
    })
  })

  describe('handleOnFileChange', () => {
    it('should send an OTP for a valid xlsx file', () => {
      const sendSpy = jest.spyOn(component, 'sendOTP').mockImplementation(() => undefined)
      const file: any = { name: 'users.xlsx' }
      component.handleOnFileChange({ target: { files: [file] } })
      expect(component.fileName).toBe('users.xlsx')
      expect(component.fileSelected).toBe(file)
      expect(fileService.validateFile).toHaveBeenCalledWith('users.xlsx', ['xlsx'])
      expect(sendSpy).toHaveBeenCalled()
      expect(component.showFileError).toBe(false)
    })

    it('should flag an invalid file', () => {
      const sendSpy = jest.spyOn(component, 'sendOTP').mockImplementation(() => undefined)
      fileService.validateFile.mockReturnValue(false)
      component.handleOnFileChange({ target: { files: [{ name: 'users.pdf' }] } })
      expect(sendSpy).not.toHaveBeenCalled()
      expect(component.showFileError).toBe(true)
    })

    it('should do nothing when no file is chosen', () => {
      const sendSpy = jest.spyOn(component, 'sendOTP').mockImplementation(() => undefined)
      component.handleOnFileChange({ target: { files: [] } })
      component.handleOnFileChange({ target: { files: null } })
      expect(sendSpy).not.toHaveBeenCalled()
      expect(component.fileName).toBeUndefined()
      expect(component.showFileError).toBe(false)
    })
  })

  describe('verifyOTP', () => {
    beforeEach(() => {
      component.userProfile = { email: 'a@b.com', mobile: '123' }
    })

    it('should open the verify dialog with the contact details', () => {
      component.verifyOTP('email')
      expect(dialog.open).toHaveBeenCalledWith(VerifyOtpComponent, {
        data: { type: 'email', email: 'a@b.com', mobile: '123' },
        disableClose: true,
        panelClass: 'common-modal',
      })
    })

    it('should resend the OTP when the dialog asks for it', () => {
      const generateSpy = jest.spyOn(component, 'generateAndVerifyOTP').mockImplementation(() => undefined)
      component.verifyOTP('email')
      resendOTP$.next('phone')
      expect(generateSpy).toHaveBeenCalledWith('phone', 'resend')
    })

    it('should show progress and upload the file once the OTP is verified', () => {
      const progressSpy = jest.spyOn(component, 'showFileUploadProgress').mockImplementation(() => undefined)
      const uploadSpy = jest.spyOn(component, 'uploadCSVFile').mockImplementation(() => undefined)
      component.verifyOTP('email')
      otpVerified$.next(true)
      expect(progressSpy).toHaveBeenCalled()
      expect(uploadSpy).toHaveBeenCalled()
    })
  })

  it('uploadWithOtp should show progress and upload the file', () => {
    const progressSpy = jest.spyOn(component, 'showFileUploadProgress').mockImplementation(() => undefined)
    const uploadSpy = jest.spyOn(component, 'uploadCSVFile').mockImplementation(() => undefined)
    component.uploadWithOtp()
    expect(progressSpy).toHaveBeenCalled()
    expect(uploadSpy).toHaveBeenCalled()
  })

  describe('uploadCSVFile', () => {
    beforeEach(() => {
      component.fileName = 'users.xlsx'
      component.fileSelected = new File(['data'], 'users.xlsx')
      component.fileUploadDialogInstance = fileDialogInstance
      component.completeOrgData = { rootOrgId: 'org1' }
    })

    it('should upload the file with the parent org data and refresh the list', () => {
      const listSpy = jest.spyOn(component, 'getBulkStatusList').mockImplementation(() => undefined)
      component.parentOrgData = { id: 'parent1' }
      component.uploadCSVFile()
      expect(fileService.uploadBulkUserTransfer).toHaveBeenCalledWith(expect.any(FormData), { rootOrgId: 'org1' }, { id: 'parent1' })
      expect(fileDialogInstance.close).toHaveBeenCalled()
      expect(matSnackBar.open).toHaveBeenCalledWith('File uploaded successfully!')
      expect(component.fileName).toBe('')
      expect(component.fileSelected).toBe('')
      expect(listSpy).toHaveBeenCalled()
    })

    it('should pass an empty parent org when there is none', () => {
      jest.spyOn(component, 'getBulkStatusList').mockImplementation(() => undefined)
      component.parentOrgData = undefined
      component.uploadCSVFile()
      expect(fileService.uploadBulkUserTransfer).toHaveBeenCalledWith(expect.any(FormData), { rootOrgId: 'org1' }, '')
    })

    it('should show a snackbar when the upload fails', () => {
      fileService.uploadBulkUserTransfer.mockReturnValue(throwError(() => ({ ok: false })))
      component.uploadCSVFile()
      expect(matSnackBar.open).toHaveBeenCalledWith('Uploading CSV file failed due to some error, please try again later!')
    })

    it('should not show a snackbar when the upload error is ok', () => {
      fileService.uploadBulkUserTransfer.mockReturnValue(throwError(() => ({ ok: true })))
      component.uploadCSVFile()
      expect(matSnackBar.open).not.toHaveBeenCalled()
    })

    it('should not upload when no file is selected', () => {
      component.fileSelected = undefined
      component.uploadCSVFile()
      expect(fileService.uploadBulkUserTransfer).not.toHaveBeenCalled()
      expect(component.showFileError).toBe(false)
    })

    it('should flag an invalid file', () => {
      fileService.validateFile.mockReturnValue(false)
      component.uploadCSVFile()
      expect(fileService.uploadBulkUserTransfer).not.toHaveBeenCalled()
      expect(component.showFileError).toBe(true)
    })
  })

  it('ngOnDestroy should unsubscribe the destroy subject', () => {
    const destroySubject: any = (component as any).destroySubject$
    const spy = jest.spyOn(destroySubject, 'unsubscribe')
    component.ngOnDestroy()
    expect(spy).toHaveBeenCalled()
  })
})
