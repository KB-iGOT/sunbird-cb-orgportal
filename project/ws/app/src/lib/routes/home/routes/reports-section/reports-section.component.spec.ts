import { HttpErrorResponse } from '@angular/common/http'
import { of, Subject, throwError } from 'rxjs'
import { environment } from '../../../../../../../../../src/environments/environment'
import { ReportsSectionComponent } from './reports-section.component'

// 'today' as the mocked DatePipe returns it for new Date()
const TODAY = '2024/06/15'

describe('ReportsSectionComponent', () => {
  let component: any
  let mockActiveRouter: any
  let mockDownloadService: any
  let mockDatePipe: any
  let mockDialog: any
  let mockEvents: any
  let mockSnackBar: any
  let mockSanitizer: any
  let mockChangeDetector: any

  const mockEvent = (): any => ({ stopPropagation: jest.fn() })
  const lookupResponse = (organizations: any[], count = organizations.length): any => of({ result: { count, organizations } })
  const dialogClosingWith = (result: any): any => ({ afterClosed: () => of(result) })

  beforeEach(() => {
    mockActiveRouter = {
      parent: {
        snapshot: {
          data: {
            configService: {
              unMappedUser: {
                id: 'user123',
                roles: ['MDO_LEADER'],
                report_access_expiry: '2024/12/31',
              },
              userProfile: {
                rootOrgId: 'rootOrg123',
                departmentName: 'Test Department',
              },
            },
          },
        },
      },
    }

    // every service method the component subscribes to returns an observable by default
    mockDownloadService = {
      getReportInfo: jest.fn().mockReturnValue(of(null)),
      getAdminsList: jest.fn().mockReturnValue(of({ content: [] })),
      getAccessDetails: jest.fn().mockReturnValue(of([])),
      updateAccessToReports: jest.fn().mockReturnValue(of({})),
      orgLookup: jest.fn().mockReturnValue(of({ result: { count: 0, organizations: [] } })),
    }

    mockDatePipe = {
      transform: jest.fn((date: any, format: string) => {
        if (!date) {
          return ''
        }
        if (date instanceof Date) {
          return TODAY
        }
        if (format === 'dd/MM/yyyy, hh:mm a') {
          return '01/01/2024, 12:00 PM'
        }
        if (format === 'dd-MMM-yyyy') {
          return `formatted ${date}`
        }
        return String(date)
      }),
    }

    mockDialog = {
      open: jest.fn().mockReturnValue(dialogClosingWith(undefined)),
    }

    mockEvents = {
      raiseInteractTelemetry: jest.fn(),
    }

    mockSnackBar = {
      open: jest.fn(),
    }

    mockSanitizer = {
      bypassSecurityTrustHtml: jest.fn((html: string) => `safe:${html}`),
    }

    mockChangeDetector = {
      detectChanges: jest.fn(),
    }

    environment.teamsUrl = 'https://teams.example.com'
    environment.karmYogiPath = '/path'

    component = new ReportsSectionComponent(
      mockActiveRouter,
      mockDownloadService,
      mockDatePipe,
      mockDialog,
      mockEvents,
      mockSnackBar,
      mockSanitizer,
      mockChangeDetector,
    )
  })

  afterEach(() => {
    component.ngOnDestroy()
    jest.restoreAllMocks()
    jest.useRealTimers()
  })

  describe('constructor', () => {
    it('should read the config service, user details and teams url', () => {
      expect(component).toBeTruthy()
      expect(component.configSvc).toBe(mockActiveRouter.parent.snapshot.data.configService)
      expect(component.userDetails.id).toBe('user123')
      expect(component.teamUrl).toBe('https://teams.example.com')
    })
  })

  describe('ngOnInit', () => {
    it('should load report info, admin table and the first page of orgs', () => {
      jest.spyOn(component, 'getReportInfo')
      jest.spyOn(component, 'setTableHeaders')
      jest.spyOn(component, 'getAdminTableData')
      jest.spyOn(component, 'initOrgsTable')

      component.ngOnInit()

      expect(component.getReportInfo).toHaveBeenCalled()
      expect(component.setTableHeaders).toHaveBeenCalled()
      expect(component.getAdminTableData).toHaveBeenCalledWith(true)
      expect(component.initOrgsTable).toHaveBeenCalled()
      expect(component.noteLoaded).toBe(true)
      expect(mockDownloadService.orgLookup).toHaveBeenCalledWith('rootOrg123', 0, 50, '')
    })
  })

  describe('ngOnDestroy', () => {
    it('should stop the search and page subscriptions', () => {
      jest.useFakeTimers()
      component.initOrgsTable()
      mockDownloadService.orgLookup.mockClear()

      component.ngOnDestroy()
      component.searchControl.setValue('health')
      jest.advanceTimersByTime(1000)
      component.onPageChange({ pageIndex: 1, pageSize: 50, length: 100 })

      expect(mockDownloadService.orgLookup).not.toHaveBeenCalled()
    })
  })

  describe('sanitizeHtml', () => {
    it('should bypass security for the given html', () => {
      expect(component.sanitizeHtml('<b>note</b>')).toBe('safe:<b>note</b>')
      expect(mockSanitizer.bypassSecurityTrustHtml).toHaveBeenCalledWith('<b>note</b>')
    })
  })

  describe('getReportInfo', () => {
    it('should set lastUpdatedOn and mark reports available', () => {
      mockDownloadService.getReportInfo.mockReturnValue(of({ lastModified: '2024-01-01', fileMetaData: { empty: false } }))

      component.getReportInfo()

      expect(component.lastUpdatedOn).toBe('01/01/2024, 12:00 PM')
      expect(component.reportsAvailbale).toBe(true)
    })

    it('should mark reports unavailable when the files are empty', () => {
      mockDownloadService.getReportInfo.mockReturnValue(of({ lastModified: '2024-01-01', fileMetaData: { empty: true } }))

      component.getReportInfo()

      expect(component.reportsAvailbale).toBe(false)
    })

    it('should mark reports unavailable when there is no last modified date', () => {
      mockDownloadService.getReportInfo.mockReturnValue(of({ fileMetaData: { empty: false } }))

      component.getReportInfo()

      expect(component.lastUpdatedOn).toBe('')
      expect(component.reportsAvailbale).toBe(false)
    })

    it('should change nothing when the response is empty', () => {
      component.getReportInfo()

      expect(component.lastUpdatedOn).toBe('')
      expect(component.reportsAvailbale).toBe(false)
    })

    it('should show the error message when the API fails', () => {
      mockDownloadService.getReportInfo.mockReturnValue(throwError(() => new HttpErrorResponse({
        error: { message: 'API Error' },
        status: 500,
      })))

      component.getReportInfo()

      expect(mockSnackBar.open).toHaveBeenCalledWith('API Error', 'X', { duration: 5000 })
    })

    it('should show a default message when the error has none', () => {
      mockDownloadService.getReportInfo.mockReturnValue(throwError(() => ({})))

      component.getReportInfo()

      expect(mockSnackBar.open).toHaveBeenCalledWith('Some thing went wrong', 'X', { duration: 5000 })
    })
  })

  describe('setTableHeaders', () => {
    it('should set the admin table columns', () => {
      component.setTableHeaders()

      expect(component.adminTableData.columns.map((column: any) => column.key))
        .toEqual(['sno', 'MDOAdmin', 'MDOAdminemail', 'expiryDate', 'assigned'])
    })
  })

  describe('getAdminTableData', () => {
    const admin = (id: string, extra: any = {}): any => ({
      id,
      firstName: `Name ${id}`,
      isDeleted: false,
      profileDetails: { personalDetails: { primaryEmail: `${id}@example.com` } },
      ...extra,
    })

    it('should request the MDO admins of the org for an MDO leader', () => {
      component.getAdminTableData()

      expect(component.showAdminsTable).toBe(true)
      expect(mockDownloadService.getAdminsList).toHaveBeenCalledWith({
        request: { filters: { rootOrgId: 'rootOrg123', 'organisations.roles': ['MDO_ADMIN'] } },
      })
      expect(mockDownloadService.getAccessDetails).toHaveBeenCalledWith('leader/readaccess')
    })

    it('should request the MDO leaders of the org for an MDO admin', () => {
      component.userDetails.roles = ['MDO_ADMIN']

      component.getAdminTableData()

      expect(component.showAdminsTable).toBe(false)
      expect(mockDownloadService.getAdminsList).toHaveBeenCalledWith({
        request: { filters: { rootOrgId: 'rootOrg123', 'organisations.roles': ['MDO_LEADER'] } },
      })
      expect(mockDownloadService.getAccessDetails).toHaveBeenCalledWith('admin/readaccess')
    })

    it('should format the admins, skipping the current user and deleted users', () => {
      jest.spyOn(component, 'getNoteList')
      mockDownloadService.getAdminsList.mockReturnValue(of({
        content: [
          admin('active'),
          admin('expired'),
          admin('noAccess'),
          admin('user123'),
          admin('deleted', { isDeleted: true }),
        ],
      }))
      mockDownloadService.getAccessDetails.mockReturnValue(of([
        { userId: 'user123', reportAccessExpiry: '2024/09/01' },
        { userId: 'active', reportAccessExpiry: '2024/12/31' },
        { userId: 'expired', reportAccessExpiry: '2024/01/01' },
      ]))

      component.getAdminTableData(true)

      const [active, expired, noAccess] = component.adminTableDataSource
      expect(component.adminTableDataSource).toHaveLength(3)
      expect(active).toEqual(expect.objectContaining({
        userID: 'active',
        MDOAdmin: 'Name active',
        MDOAdminemail: 'active@example.com',
        expiryDate: new Date('2024/12/31'),
        assigned: true,
        buttonText: 'Give Access',
        preExpiryDate: '2024/12/31',
      }))
      expect(expired).toEqual(expect.objectContaining({
        assigned: false,
        buttonText: 'Access Expired',
        startDate: new Date('2024/01/01'),
      }))
      expect(noAccess).toEqual(expect.objectContaining({ expiryDate: '', assigned: false, buttonText: 'Give Access' }))
      expect(component.showLoaderOnTable).toBe(false)
      expect(component.noteLoaded).toBe(true)
      expect(component.getNoteList).toHaveBeenCalledWith(true, true, '2024/09/01')
    })

    it('should use an empty expiry when there are no access details', () => {
      mockDownloadService.getAdminsList.mockReturnValue(of({ content: [admin('admin1')] }))
      mockDownloadService.getAccessDetails.mockReturnValue(of([]))

      component.getAdminTableData(true)

      expect(component.adminTableDataSource[0]).toEqual(expect.objectContaining({ expiryDate: '', assigned: false }))
      expect(component.reportAccessExpireDate).toBe('')
    })

    it('should give an empty list when the admins response has no content', () => {
      jest.spyOn(component, 'getNoteList')
      mockDownloadService.getAdminsList.mockReturnValue(of(null))

      component.getAdminTableData(true)

      expect(component.adminTableDataSource).toEqual([])
      expect(component.getNoteList).toHaveBeenCalledWith(true, false, '')
    })

    it('should not build the notes when they are not asked for', () => {
      jest.spyOn(component, 'getNoteList')

      component.getAdminTableData()

      expect(component.getNoteList).not.toHaveBeenCalled()
    })

    it('should show the error and build the notes from the user details when the API fails', () => {
      jest.spyOn(component, 'getNoteList')
      mockDownloadService.getAdminsList.mockReturnValue(throwError(() => new HttpErrorResponse({
        error: { message: 'API Error' },
        status: 500,
      })))

      component.getAdminTableData(true)

      expect(mockSnackBar.open).toHaveBeenCalledWith('API Error', 'X', { duration: 5000 })
      expect(component.noteLoaded).toBe(true)
      expect(component.showLoaderOnTable).toBe(false)
      expect(component.getNoteList).toHaveBeenCalledWith(true, false, '2024/12/31')
    })

    it('should show a default message when the error has none', () => {
      mockDownloadService.getAccessDetails.mockReturnValue(throwError(() => ({})))

      component.getAdminTableData()

      expect(mockSnackBar.open).toHaveBeenCalledWith('Some thing went wrong', 'X', { duration: 5000 })
    })
  })

  describe('getNoteList', () => {
    describe('when the org has users', () => {
      it('should give an MDO leader access with the grant notes', () => {
        component.getNoteList(true, true, '2024/12/31')

        expect(component.reportAccessExpireDate).toBe('2024/12/31')
        expect(component.hassAccessToreports).toBe(true)
        expect(component.reportsNoteList).toHaveLength(2)
        expect(component.reportsNoteList[0]).toContain('You can grant access to these reports')
      })

      it('should deny an MDO admin that was never granted access', () => {
        component.getNoteList(false, true, '')

        expect(component.hassAccessToreports).toBe(false)
        expect(component.reportsNoteList[0]).toContain('has not granted you access')
      })

      it('should give an MDO admin access until the expiry date', () => {
        component.getNoteList(false, true, '2024/12/31')

        expect(component.hassAccessToreports).toBe(true)
        expect(component.reportsNoteList).toHaveLength(2)
        expect(component.reportsNoteList[1]).toContain('formatted 2024/12/31')
      })

      it('should give an MDO admin access on the expiry day itself', () => {
        component.getNoteList(false, true, TODAY)

        expect(component.hassAccessToreports).toBe(true)
      })

      it('should deny an MDO admin whose access expired', () => {
        component.getNoteList(false, true, '2024/01/01')

        expect(component.hassAccessToreports).toBe(false)
        expect(component.reportsNoteList).toHaveLength(1)
        expect(component.reportsNoteList[0]).toContain('Your access to reports expired on formatted 2024/01/01')
      })
    })

    describe('when the org has no users', () => {
      it('should give an MDO leader access with the onboarding notes', () => {
        component.getNoteList(true, false, '')

        expect(component.hassAccessToreports).toBe(true)
        expect(component.reportsNoteList).toHaveLength(3)
        expect(component.reportsNoteList[0]).toContain('doesn’t have an MDO Admin role')
      })

      it('should deny an MDO admin that was never granted access', () => {
        component.getNoteList(false, false, '')

        expect(component.hassAccessToreports).toBe(false)
        expect(component.isOrgHasLeaderRole).toBe(true)
        expect(component.reportsNoteList[0]).toContain('has not granted you access')
      })

      it('should tell an MDO admin that the org has no MDO leader', () => {
        component.getNoteList(false, false, '2024/12/31')

        expect(component.hassAccessToreports).toBe(false)
        expect(component.isOrgHasLeaderRole).toBe(false)
        expect(component.reportsNoteList).toHaveLength(2)
        expect(component.reportsNoteList[0]).toContain('https://teams.example.com')
      })
    })
  })

  describe('raiseTelemetry', () => {
    it('should raise the download reports click event', () => {
      component.raiseTelemetry()

      expect(mockEvents.raiseInteractTelemetry).toHaveBeenCalledWith(expect.objectContaining({ id: 'report-download' }), {})
    })
  })

  describe('updateAccess', () => {
    const rowData = { userID: 'admin123', expiryDate: '2024-12-31' }

    it('should grant access, show the message and reload the admins', () => {
      jest.spyOn(component, 'getAdminTableData')
      mockDownloadService.updateAccessToReports.mockReturnValue(of({ result: { message: 'Access granted successfully' } }))

      component.updateAccess(rowData)

      expect(component.panelStateAccessCtrl).toBe(true)
      expect(mockDownloadService.updateAccessToReports).toHaveBeenCalledWith({
        request: { userId: 'admin123', reportExpiryDate: '2024-12-31' },
      })
      expect(mockSnackBar.open).toHaveBeenCalledWith('Access granted successfully', 'X', { duration: 5000 })
      expect(component.getAdminTableData).toHaveBeenCalled()
    })

    it('should show a default success message when the response has none', () => {
      mockDownloadService.updateAccessToReports.mockReturnValue(of({ result: {} }))

      component.updateAccess(rowData)

      expect(mockSnackBar.open).toHaveBeenCalledWith('Report access has been granted successfully', 'X', { duration: 5000 })
    })

    it('should only reload the admins when the response has no result', () => {
      jest.spyOn(component, 'getAdminTableData')

      component.updateAccess(rowData)

      expect(mockSnackBar.open).not.toHaveBeenCalled()
      expect(component.getAdminTableData).toHaveBeenCalled()
    })

    it('should show the error and reload the admins when the API fails', () => {
      jest.spyOn(component, 'getAdminTableData')
      mockDownloadService.updateAccessToReports.mockReturnValue(throwError(() => new HttpErrorResponse({
        error: { message: 'Update failed' },
        status: 500,
      })))

      component.updateAccess(rowData)

      expect(mockSnackBar.open).toHaveBeenCalledWith('Update failed', 'X', { duration: 5000 })
      expect(component.getAdminTableData).toHaveBeenCalled()
    })
  })

  describe('copyToClipboard', () => {
    let textArea: any
    let execCommand: any

    beforeEach(() => {
      textArea = { value: '', select: jest.fn() }
      execCommand = jest.fn()
      const doc: any = document
      doc.execCommand = execCommand
      jest.spyOn(document, 'createElement').mockReturnValue(textArea)
      jest.spyOn(document.body, 'appendChild').mockImplementation((node: any) => node)
      jest.spyOn(document.body, 'removeChild').mockImplementation((node: any) => node)
    })

    it('should copy the download password', () => {
      component.password = 'testPassword'

      component.copyToClipboard()

      expect(textArea.value).toBe('testPassword')
      expect(textArea.select).toHaveBeenCalled()
      expect(execCommand).toHaveBeenCalledWith('copy')
      expect(document.body.appendChild).toHaveBeenCalledWith(textArea)
      expect(document.body.removeChild).toHaveBeenCalledWith(textArea)
      expect(mockSnackBar.open).toHaveBeenCalledWith('Password copied to clipboard.', 'X', { duration: 5000 })
    })

    it('should prefer the report password from the download dialog', () => {
      component.password = 'testPassword'
      component.customReportPwd = 'reportPassword'

      component.copyToClipboard()

      expect(textArea.value).toBe('reportPassword')
    })
  })

  describe('openVideoPopup', () => {
    const videoDialogConfig = (videoLink: string): any => ({
      data: { videoLink },
      disableClose: true,
      width: '50%',
      height: '60%',
      panelClass: 'overflow-visable',
    })

    it('should open the MDO leader video', () => {
      component.openVideoPopup()

      expect(mockDialog.open).toHaveBeenCalledWith(expect.any(Function),
                                                   videoDialogConfig('/path/assets/public/content/guide-videos/MDO-leader-reports.MP4'))
    })

    it('should open the MDO admin video', () => {
      component.userDetails.roles = ['MDO_ADMIN']

      component.openVideoPopup()

      expect(mockDialog.open).toHaveBeenCalledWith(expect.any(Function),
                                                   videoDialogConfig('/path/assets/public/content/guide-videos/MDO-admin-reports.mp4'))
    })
  })

  describe('matSort', () => {
    it('should set the table sort only once', () => {
      const firstSort: any = { sortChange: new Subject(), initialized: of(null) }
      const secondSort: any = { sortChange: new Subject(), initialized: of(null) }

      component.matSort = firstSort
      component.matSort = secondSort

      expect(component.dataSource.sort).toBe(firstSort)
    })
  })

  describe('org table (org-lookup)', () => {
    beforeEach(() => {
      jest.useFakeTimers()
    })

    it('should load the first page under the root org and keep the root org on top', () => {
      mockDownloadService.orgLookup.mockReturnValue(lookupResponse([{ id: 'sub1', name: 'Sub Org' }], 120))

      component.initOrgsTable()

      expect(mockDownloadService.orgLookup).toHaveBeenCalledWith('rootOrg123', 0, 50, '')
      expect(component.totalOrgsCount).toBe(120)
      expect(component.isOrgsLoading).toBe(false)
      expect(component.dataSource.data).toEqual([
        { orgName: 'Test Department', sbOrgId: 'rootOrg123' },
        { orgName: 'Sub Org', sbOrgId: 'sub1' },
      ])
      expect(mockChangeDetector.detectChanges).toHaveBeenCalled()
    })

    it('should not add the root org twice when the API returns it', () => {
      mockDownloadService.orgLookup.mockReturnValue(lookupResponse([
        { id: 'sub1', name: 'Sub Org' },
        { id: 'rootOrg123', name: 'Test Department' },
      ]))

      component.initOrgsTable()

      expect(component.dataSource.data.map((row: any) => row.sbOrgId)).toEqual(['sub1', 'rootOrg123'])
    })

    it('should skip orgs without an id', () => {
      mockDownloadService.orgLookup.mockReturnValue(lookupResponse([null, { name: 'No Id' }, { id: 'sub1', name: 'Sub Org' }]))

      component.initOrgsTable()

      expect(component.dataSource.data.map((row: any) => row.sbOrgId)).toEqual(['rootOrg123', 'sub1'])
    })

    it('should show only the root org when the response has no organizations', () => {
      mockDownloadService.orgLookup.mockReturnValue(of({ result: { count: 0, organizations: null } }))

      component.initOrgsTable()

      expect(component.totalOrgsCount).toBe(0)
      expect(component.dataSource.data).toEqual([{ orgName: 'Test Department', sbOrgId: 'rootOrg123' }])
    })

    it('should set the loader while the request is pending', () => {
      const response$ = new Subject<any>()
      mockDownloadService.orgLookup.mockReturnValue(response$)

      component.initOrgsTable()
      expect(component.isOrgsLoading).toBe(true)

      response$.next({ result: { count: 0, organizations: [] } })
      expect(component.isOrgsLoading).toBe(false)
    })

    it('should ignore the response of an older request', () => {
      const firstPage$ = new Subject<any>()
      const secondPage$ = new Subject<any>()
      mockDownloadService.orgLookup.mockReturnValueOnce(firstPage$).mockReturnValueOnce(secondPage$)

      component.initOrgsTable()
      component.onPageChange({ pageIndex: 1, pageSize: 50, length: 100 })
      secondPage$.next({ result: { count: 100, organizations: [{ id: 'page2', name: 'Page 2 Org' }] } })
      firstPage$.next({ result: { count: 100, organizations: [{ id: 'page1', name: 'Page 1 Org' }] } })

      expect(component.dataSource.data).toEqual([{ orgName: 'Page 2 Org', sbOrgId: 'page2' }])
    })

    it('should not add the root org on later pages', () => {
      component.initOrgsTable()
      mockDownloadService.orgLookup.mockReturnValue(lookupResponse([{ id: 'sub2', name: 'Other Org' }], 120))

      component.onPageChange({ pageIndex: 2, pageSize: 20, length: 120 })

      expect(component.pageNumber).toBe(2)
      expect(component.pageSize).toBe(20)
      expect(mockDownloadService.orgLookup).toHaveBeenLastCalledWith('rootOrg123', 2, 20, '')
      expect(component.dataSource.data).toEqual([{ orgName: 'Other Org', sbOrgId: 'sub2' }])
    })

    it('should search 1s after typing, from the first page with an empty table', () => {
      component.initOrgsTable()
      component.onPageChange({ pageIndex: 3, pageSize: 20, length: 120 })
      component.dataSource.data = [{ orgName: 'Old Org', sbOrgId: 'old' }]
      mockDownloadService.orgLookup.mockClear()
      mockDownloadService.orgLookup.mockReturnValue(new Subject<any>())

      component.searchControl.setValue('  health ')
      jest.advanceTimersByTime(999)
      expect(mockDownloadService.orgLookup).not.toHaveBeenCalled()

      jest.advanceTimersByTime(1)
      expect(component.searchQuery).toBe('health')
      expect(component.pageNumber).toBe(0)
      expect(component.totalOrgsCount).toBe(0)
      expect(component.dataSource.data).toEqual([])
      expect(mockDownloadService.orgLookup).toHaveBeenCalledTimes(1)
      expect(mockDownloadService.orgLookup).toHaveBeenCalledWith('rootOrg123', 0, 20, 'health')
    })

    it('should wait 1s after the last key before searching', () => {
      component.initOrgsTable()
      mockDownloadService.orgLookup.mockClear()

      component.searchControl.setValue('h')
      jest.advanceTimersByTime(600)
      component.searchControl.setValue('he')
      jest.advanceTimersByTime(600)
      expect(mockDownloadService.orgLookup).not.toHaveBeenCalled()

      jest.advanceTimersByTime(400)
      expect(mockDownloadService.orgLookup).toHaveBeenCalledTimes(1)
      expect(mockDownloadService.orgLookup).toHaveBeenCalledWith('rootOrg123', 0, 50, 'he')
    })

    it('should not search again when only spaces around the text changed', () => {
      component.initOrgsTable()
      component.searchControl.setValue('health')
      jest.advanceTimersByTime(1000)
      mockDownloadService.orgLookup.mockClear()

      component.searchControl.setValue('  health ')
      jest.advanceTimersByTime(1000)

      expect(component.searchQuery).toBe('health')
      expect(mockDownloadService.orgLookup).not.toHaveBeenCalled()
    })

    it('should load all orgs again when the search is cleared', () => {
      component.initOrgsTable()
      component.searchControl.setValue('health')
      jest.advanceTimersByTime(1000)
      mockDownloadService.orgLookup.mockClear()

      component.searchControl.setValue(null)
      jest.advanceTimersByTime(1000)

      expect(component.searchQuery).toBe('')
      expect(mockDownloadService.orgLookup).toHaveBeenCalledWith('rootOrg123', 0, 50, '')
    })

    it('should keep the root org on top when it matches the search', () => {
      component.initOrgsTable()
      mockDownloadService.orgLookup.mockReturnValue(lookupResponse([{ id: 'sub1', name: 'Test Sub Org' }]))

      component.searchControl.setValue('DEPART')
      jest.advanceTimersByTime(1000)

      expect(component.dataSource.data.map((row: any) => row.sbOrgId)).toEqual(['rootOrg123', 'sub1'])
    })

    it('should leave the root org out when it does not match the search', () => {
      component.initOrgsTable()
      mockDownloadService.orgLookup.mockReturnValue(lookupResponse([{ id: 'sub1', name: 'Health Org' }]))

      component.searchControl.setValue('health')
      jest.advanceTimersByTime(1000)

      expect(component.dataSource.data).toEqual([{ orgName: 'Health Org', sbOrgId: 'sub1' }])
    })

    it('should leave the root org out of a search when it has no name', () => {
      component.configSvc.userProfile.departmentName = undefined
      component.initOrgsTable()
      mockDownloadService.orgLookup.mockReturnValue(lookupResponse([]))

      component.searchControl.setValue('health')
      jest.advanceTimersByTime(1000)

      expect(component.dataSource.data).toEqual([])
    })

    it('should keep selected rows (with their status) when they come back on a page', () => {
      const selected = { orgName: 'Sub Org', sbOrgId: 'sub1', status: 'Failed' }
      component.selection.select(selected)
      mockDownloadService.orgLookup.mockReturnValue(lookupResponse([{ id: 'sub1', name: 'Sub Org' }]))

      component.initOrgsTable()

      expect(component.dataSource.data[1]).toBe(selected)
      expect(component.selection.isSelected(component.dataSource.data[1])).toBe(true)
    })

    it('should show the API error and empty the table when the lookup fails', () => {
      mockDownloadService.orgLookup.mockReturnValue(throwError(() => ({ error: { params: { errmsg: 'lookup failed' } } })))

      component.initOrgsTable()

      expect(mockSnackBar.open).toHaveBeenCalledWith('lookup failed', 'X', { duration: 5000 })
      expect(component.totalOrgsCount).toBe(0)
      expect(component.isOrgsLoading).toBe(false)
    })

    it('should show a default message when the lookup error has none, and keep working', () => {
      mockDownloadService.orgLookup.mockReturnValueOnce(throwError(() => ({})))

      component.initOrgsTable()
      component.onPageChange({ pageIndex: 0, pageSize: 50, length: 0 })

      expect(mockSnackBar.open).toHaveBeenCalledWith('Something went wrong. Please try after sometime.', 'X', { duration: 5000 })
      expect(mockDownloadService.orgLookup).toHaveBeenCalledTimes(2)
    })
  })

  describe('selection', () => {
    const rowA = { orgName: 'A', sbOrgId: 'a' }
    const rowB = { orgName: 'B', sbOrgId: 'b' }

    it('should not treat an empty page as all selected', () => {
      component.dataSource.data = []

      expect(component.isAllSelected()).toBe(false)
    })

    it('should select and deselect only the rows of the current page', () => {
      const otherPageRow = { orgName: 'Elsewhere', sbOrgId: 'x' }
      component.selection.select(otherPageRow)
      component.dataSource.data = [rowA, rowB]

      component.masterToggle()
      expect(component.isAllSelected()).toBe(true)
      expect(component.selection.selected).toHaveLength(3)

      component.masterToggle()
      expect(component.selection.selected).toEqual([otherPageRow])
    })

    it('should toggle a single row', () => {
      component.toggleSelection(rowA)
      expect(component.selection.isSelected(rowA)).toBe(true)

      component.toggleSelection(rowA)
      expect(component.selection.isSelected(rowA)).toBe(false)
    })

    it('should unselect all rows', () => {
      component.selection.select(rowA, rowB)

      component.unselectAll()

      expect(component.selection.selected).toEqual([])
    })
  })

  describe('downloadReportsForEach', () => {
    beforeEach(() => {
      mockDownloadService.orgLookup.mockReturnValue(lookupResponse([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]))
      component.initOrgsTable()
    })

    it('should open the download dialog for the selected orgs', () => {
      const event = mockEvent()
      const [, rowA] = component.dataSource.data
      component.selection.select(rowA)

      component.downloadReportsForEach(event)

      expect(event.stopPropagation).toHaveBeenCalled()
      expect(mockDialog.open).toHaveBeenCalledWith(expect.any(Function), {
        panelClass: 'info-dialog-download',
        data: { items: [rowA], rootOrgId: 'rootOrg123', type: 'download-file-with-progress' },
        disableClose: true,
      })
    })

    it('should do nothing when nothing is selected', () => {
      const event = mockEvent()

      component.downloadReportsForEach(event)

      expect(event.stopPropagation).toHaveBeenCalled()
      expect(mockDialog.open).not.toHaveBeenCalled()
    })

    it('should change nothing when the dialog closes without a result', () => {
      component.selection.select(component.dataSource.data[1])

      component.downloadReportsForEach(mockEvent())

      expect(component.customReportPwd).toBe('')
      expect(component.dataSource.data[1].status).toBeUndefined()
      expect(mockEvents.raiseInteractTelemetry).not.toHaveBeenCalled()
    })

    it('should keep the password when the dialog closes without results', () => {
      component.selection.select(component.dataSource.data[1])
      mockDialog.open.mockReturnValue(dialogClosingWith({ cancelled: true, password: 'pwd' }))

      component.downloadReportsForEach(mockEvent())

      expect(component.customReportPwd).toBe('pwd')
      expect(mockEvents.raiseInteractTelemetry).not.toHaveBeenCalled()
    })

    it('should set Success / Failed on the rows and raise telemetry after the downloads', () => {
      const [, rowA, rowB] = component.dataSource.data
      component.selection.select(rowA, rowB)
      mockDialog.open.mockReturnValue(dialogClosingWith({
        completed: true,
        password: 'pwd',
        results: [
          { item: rowA, status: 'Success' },
          { item: rowB, status: 'Failed' },
          { item: { sbOrgId: 'notSelected' }, status: 'Success' },
          { status: 'Failed' },
        ],
      }))

      component.downloadReportsForEach(mockEvent())

      expect(component.dataSource.data[1].status).toBe('Success')
      expect(component.dataSource.data[2].status).toBe('Failed')
      expect(component.customReportPwd).toBe('pwd')
      expect(mockEvents.raiseInteractTelemetry).toHaveBeenCalled()
      expect(mockChangeDetector.detectChanges).toHaveBeenCalled()
    })

    it('should keep the status of a deselected row after a page change and coming back', () => {
      const rowB = component.dataSource.data[2]
      component.selection.select(rowB)
      mockDialog.open.mockReturnValue(dialogClosingWith({ results: [{ item: rowB, status: 'Failed' }] }))
      component.downloadReportsForEach(mockEvent())
      component.selection.deselect(rowB)

      component.onPageChange({ pageIndex: 1, pageSize: 50, length: 2 })
      component.onPageChange({ pageIndex: 0, pageSize: 50, length: 2 })

      expect(component.dataSource.data[2]).not.toBe(rowB)
      expect(component.dataSource.data[2]).toEqual({ orgName: 'B', sbOrgId: 'b', status: 'Failed' })
    })
  })

  describe('retryDownload', () => {
    beforeEach(() => {
      mockDownloadService.orgLookup.mockReturnValue(lookupResponse([{ id: 'b', name: 'B' }]))
      component.initOrgsTable()
    })

    it('should set the row to Pending and download only that row', () => {
      const event = mockEvent()
      const rowB = component.dataSource.data[1]
      jest.spyOn(component, 'downloadReportsForEach')

      component.retryDownload(event, rowB)

      expect(event.stopPropagation).toHaveBeenCalled()
      expect(rowB.status).toBe('Pending')
      expect(component.downloadReportsForEach).toHaveBeenCalledWith(event, [rowB])
    })

    it('should show the new status once the retry finishes', () => {
      const rowB = component.dataSource.data[1]
      component.selection.select(rowB)
      let statusWhileRetrying = ''
      mockDialog.open.mockImplementation(() => {
        statusWhileRetrying = rowB.status
        return dialogClosingWith({ results: [{ item: rowB, status: 'Success' }] })
      })

      component.retryDownload(mockEvent(), rowB)

      expect(statusWhileRetrying).toBe('Pending')
      expect(component.dataSource.data[1].status).toBe('Success')
    })
  })
})
