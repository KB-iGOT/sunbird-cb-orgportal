import { of, throwError, Subject } from 'rxjs'
import { OrgHierarchyMappingComponent } from './org-hierarchy-mapping.component'

describe('OrgHierarchyMappingComponent', () => {
  let component: any
  let snackbar: any
  let orgHieService: any
  let loaderService: any
  let router: any
  let activeRoute: any
  let dialog: any
  let roles: Set<string>

  const successOrgRes = (response: any) => ({ params: { status: 'success' }, result: { response } })
  const successHierarchyRes = (result: any) => ({ result, params: { status: 'SUCCESS' } })

  beforeEach(() => {
    roles = new Set<string>()
    snackbar = { open: jest.fn() }
    orgHieService = {
      getUserRoles: jest.fn(() => roles),
      getCenterOrStateList: jest.fn(() => of(null)),
      createMasterFrameWork: jest.fn(() => of(null)),
      getRootOrgId: jest.fn(() => 'root1'),
      downloadSampleTemplate: jest.fn(() => of('blob')),
      exportFramework: jest.fn(() => of('blob')),
      saveDownloadedFile: jest.fn(() => true),
      getErrorMessage: jest.fn(() => Promise.resolve('')),
      uploadFreameworkTemplate: jest.fn(() => of({})),
      isBulkUploadSuccess: jest.fn(() => true),
      getOrgReadData: jest.fn(() => of(null)),
      readOrgHierarchy: jest.fn(() => of(null)),
    }
    loaderService = { changeLoaderState: jest.fn() }
    router = { navigate: jest.fn() }
    activeRoute = {
      snapshot: {
        parent: {
          data: {
            configService: {
              userRoles: ['MDO_ADMIN'],
              userProfile: { rootOrgId: 'org1' },
            },
          },
        },
      },
    }
    dialog = { open: jest.fn() }

    component = new OrgHierarchyMappingComponent(snackbar, orgHieService, loaderService, router, activeRoute, dialog)
    jest.spyOn(console, 'log').mockImplementation(() => undefined)
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  describe('getters', () => {
    it('should read userRoles and orgId from the route', () => {
      expect(component.userRoles).toEqual(['MDO_ADMIN'])
      expect(component.orgId).toBe('org1')
    })
  })

  describe('lifecycle', () => {
    it('ngOnInit should copy organizations and load org details', () => {
      const spy = jest.spyOn(component, 'getOrgReadAndDetails').mockResolvedValue(undefined)
      component.allOrganizations = [{ identifier: 'a' }]
      component.ngOnInit()
      expect(component.filteredOrganizations).toEqual([{ identifier: 'a' }])
      expect(spy).toHaveBeenCalled()
    })

    it('ngOnDestroy should complete destroy$', () => {
      const destroy$: any = component.destroy$
      const nextSpy = jest.spyOn(destroy$, 'next')
      const completeSpy = jest.spyOn(destroy$, 'complete')
      component.ngOnDestroy()
      expect(nextSpy).toHaveBeenCalled()
      expect(completeSpy).toHaveBeenCalled()
    })

    it('ngAfterViewInit should do nothing without singleSelect', () => {
      component.singleSelect = undefined
      expect(() => component.ngAfterViewInit()).not.toThrow()
    })

    it('ngAfterViewInit should focus search on open and reset search on close', () => {
      jest.useFakeTimers()
      const openedChange = new Subject<boolean>()
      const focus = jest.fn()
      component.singleSelect = { openedChange }
      component.searchInput = { nativeElement: { focus } }
      component.searchControl.setValue('abc')
      component.ngAfterViewInit()

      openedChange.next(true)
      jest.runAllTimers()
      expect(focus).toHaveBeenCalled()

      openedChange.next(false)
      expect(component.searchControl.value).toBe('')
    })
  })

  describe('filterOrganizations', () => {
    beforeEach(() => {
      component.allOrganizations = [{ orgName: 'Alpha' }, { orgName: 'Beta' }]
    })

    it('should reset list when value is empty', () => {
      component.filterOrganizations('')
      expect(component.filteredOrganizations.length).toBe(2)
    })

    it('should filter by org name', () => {
      component.filterOrganizations('alp')
      expect(component.filteredOrganizations).toEqual([{ orgName: 'Alpha' }])
    })
  })

  describe('orgSelected', () => {
    it('should load list when a different type is selected', () => {
      const spy = jest.spyOn(component, 'getCentenrOrStateList').mockResolvedValue(undefined)
      component.orgSelected('ministry')
      expect(component.selectedOrgType).toBe('ministry')
      expect(spy).toHaveBeenCalledWith('ministry')
    })

    it('should not reload when the same type is selected', () => {
      const spy = jest.spyOn(component, 'getCentenrOrStateList').mockResolvedValue(undefined)
      component.orgSelected('state')
      expect(spy).not.toHaveBeenCalled()
    })
  })

  describe('getCentenrOrStateList', () => {
    it('should set organizations for ministry', async () => {
      const content = [{ identifier: '1', orgName: 'Org' }]
      orgHieService.getCenterOrStateList.mockReturnValue(of({ result: { response: { content } } }))
      await component.getCentenrOrStateList('ministry', 'q')
      const body: any = orgHieService.getCenterOrStateList.mock.calls[0][0]
      expect(body.request.filters.sbOrgType).toBe('ministry')
      expect(body.request.query).toBe('q')
      expect(component.allOrganizations).toEqual(content)
      expect(component.filteredOrganizations).toEqual(content)
    })

    it('should clear organizations for state when content is empty', async () => {
      orgHieService.getCenterOrStateList.mockReturnValue(of({ result: { response: { content: [] } } }))
      await component.getCentenrOrStateList('state')
      const body: any = orgHieService.getCenterOrStateList.mock.calls[0][0]
      expect(body.request.filters.sbOrgType).toBe('state')
      expect(component.allOrganizations).toEqual([])
    })

    it('should handle api error and unknown type', async () => {
      orgHieService.getCenterOrStateList.mockReturnValue(throwError(() => ({})))
      await component.getCentenrOrStateList('other')
      const body: any = orgHieService.getCenterOrStateList.mock.calls[0][0]
      expect(body.request.filters.sbOrgType).toBe('')
      expect(component.filteredOrganizations).toEqual([])
      expect(loaderService.changeLoaderState).toHaveBeenCalledWith(false)
    })
  })

  describe('role checks', () => {
    it('checkIfMdoL0 should be true for ministry org with mdo_leader', () => {
      roles.add('mdo_leader')
      component.orgReadData = { sbOrgType: 'Ministry' }
      expect(component.checkIfMdoL0()).toBe(true)
    })

    it('checkIfMdoL0 should be false without org data', () => {
      component.orgReadData = undefined
      expect(component.checkIfMdoL0()).toBe(false)
    })

    it('checkIfMdoL0Admin should be true for state org with mdo_admin', () => {
      roles.add('mdo_admin')
      component.orgReadData = { sbOrgType: 'state' }
      expect(component.checkIfMdoL0Admin()).toBe(true)
    })

    it('checkIfMdoL0Admin should be false for ministry org without role', () => {
      component.orgReadData = { sbOrgType: 'ministry' }
      expect(component.checkIfMdoL0Admin()).toBe(false)
    })

    it('checkIfParentIsMdoL0 should check parent org type', () => {
      component.parentOrgReadData = { sbOrgType: 'state' }
      expect(component.checkIfParentIsMdoL0()).toBe(true)
      component.parentOrgReadData = { sbOrgType: 'ministry' }
      expect(component.checkIfParentIsMdoL0()).toBe(true)
      component.parentOrgReadData = { sbOrgType: 'other' }
      expect(component.checkIfParentIsMdoL0()).toBe(false)
    })
  })

  describe('getOrgDetails', () => {
    it('should return null when no org is selected', () => {
      expect(component.getOrgDetails()).toBeNull()
    })

    it('should return null when nothing matches the role checks and list is empty', () => {
      component.organizationCtrl.setValue('x')
      component.filteredOrganizations = []
      expect(component.getOrgDetails()).toBeNull()
    })

    it('should return orgReadData for MDO L0', () => {
      roles.add('mdo_leader')
      component.orgReadData = { sbOrgType: 'ministry', id: 'o1' }
      component.organizationCtrl.setValue('o1')
      expect(component.getOrgDetails()).toBe(component.orgReadData)
    })

    it('should return orgReadData for MDO L0 admin', () => {
      roles.add('mdo_admin')
      component.orgReadData = { sbOrgType: 'state', id: 'o1' }
      component.organizationCtrl.setValue('o1')
      expect(component.getOrgDetails()).toBe(component.orgReadData)
    })

    it('should return parentOrgReadData when parent is L0', () => {
      component.orgReadData = { sbOrgType: 'other' }
      component.parentOrgReadData = { sbOrgType: 'state', id: 'p1' }
      component.organizationCtrl.setValue('p1')
      expect(component.getOrgDetails()).toBe(component.parentOrgReadData)
    })

    it('should find org from filtered list', () => {
      component.filteredOrganizations = [{ identifier: 'a' }, { identifier: 'b' }]
      component.organizationCtrl.setValue('b')
      expect(component.getOrgDetails()).toEqual({ identifier: 'b' })
      component.organizationCtrl.setValue('z')
      expect(component.getOrgDetails()).toBeNull()
    })
  })

  describe('hasOrgHierarchyFrameworkId', () => {
    it('should return false when no org is selected', () => {
      expect(component.hasOrgHierarchyFrameworkId()).toBe(false)
    })

    it('should use orgReadData for MDO L0', () => {
      roles.add('mdo_leader')
      component.orgReadData = { sbOrgType: 'ministry', id: 'o1' }
      component.organizationCtrl.setValue('o1')
      component.organisationHierarchyCreated = true
      expect(component.hasOrgHierarchyFrameworkId()).toBe(true)
    })

    it('should use orgReadData for MDO L0 admin', () => {
      roles.add('mdo_admin')
      component.orgReadData = { sbOrgType: 'ministry', id: 'o1' }
      component.organizationCtrl.setValue('o1')
      component.organisationHierarchyCreated = false
      expect(component.hasOrgHierarchyFrameworkId()).toBe(false)
    })

    it('should use parentOrgReadData when parent is L0', () => {
      component.parentOrgReadData = { sbOrgType: 'ministry', id: 'p1' }
      component.organizationCtrl.setValue('p1')
      component.organisationHierarchyCreated = true
      expect(component.hasOrgHierarchyFrameworkId()).toBe(true)
    })

    it('should use filtered list otherwise', () => {
      component.filteredOrganizations = [{ identifier: 'a' }]
      component.organizationCtrl.setValue('a')
      component.organisationHierarchyCreated = true
      expect(component.hasOrgHierarchyFrameworkId()).toBe(false)
    })
  })

  describe('cancelHierarchyCreation', () => {
    it('should reset control, list and close select', () => {
      const close = jest.fn()
      component.singleSelect = { close }
      component.allOrganizations = [{ identifier: 'a' }]
      component.organizationCtrl.setValue('a')
      component.cancelHierarchyCreation()
      expect(component.organizationCtrl.value).toBeNull()
      expect(component.filteredOrganizations).toEqual([{ identifier: 'a' }])
      expect(close).toHaveBeenCalled()
    })

    it('should not fail without singleSelect', () => {
      component.singleSelect = undefined
      expect(() => component.cancelHierarchyCreation()).not.toThrow()
    })
  })

  describe('createNewHierarchy', () => {
    it('should do nothing when no org is selected', async () => {
      await component.createNewHierarchy()
      expect(orgHieService.createMasterFrameWork).not.toHaveBeenCalled()
    })

    it('should create framework for MDO L0 org', async () => {
      jest.useFakeTimers()
      roles.add('mdo_leader')
      component.orgReadData = { sbOrgType: 'ministry', id: 'o1', orgName: 'Org1' }
      orgHieService.createMasterFrameWork.mockReturnValue(of({ result: { framework: {} } }))
      const listSpy = jest.spyOn(component, 'getCentenrOrStateList').mockResolvedValue(undefined)
      await component.createNewHierarchy()
      expect(orgHieService.createMasterFrameWork).toHaveBeenCalledWith({ frameworkName: 'org_hierarchy', identifier: 'o1' })
      jest.advanceTimersByTime(2000)
      expect(listSpy).not.toHaveBeenCalled()
      expect(snackbar.open).toHaveBeenCalledWith('Framework created successfully for Org1')
    })

    it('should create framework for a selected non L0 org and reload list', async () => {
      jest.useFakeTimers()
      component.filteredOrganizations = [{ identifier: 'a', orgName: 'A' }]
      component.organizationCtrl.setValue('a')
      orgHieService.createMasterFrameWork.mockReturnValue(of({ result: { framework: {} } }))
      const listSpy = jest.spyOn(component, 'getCentenrOrStateList').mockResolvedValue(undefined)
      await component.createNewHierarchy()
      expect(orgHieService.createMasterFrameWork).toHaveBeenCalledWith({ frameworkName: 'org_hierarchy', identifier: 'a' })
      jest.advanceTimersByTime(2000)
      expect(listSpy).toHaveBeenCalledWith('state')
      expect(component.organizationCtrl.value).toBe('a')
    })

    it('should show error message when api fails with errMsg', async () => {
      component.filteredOrganizations = [{ identifier: 'a', orgName: 'A' }]
      component.organizationCtrl.setValue('a')
      orgHieService.createMasterFrameWork.mockReturnValue(throwError(() => ({ error: { params: { errMsg: 'boom' } } })))
      const cancelSpy = jest.spyOn(component, 'cancelHierarchyCreation')
      await component.createNewHierarchy()
      expect(snackbar.open).toHaveBeenCalledWith('boom')
      expect(cancelSpy).toHaveBeenCalled()
      expect(snackbar.open).toHaveBeenCalledWith('Failed to create framework for A')
    })

    it('should show failure message when api fails without errMsg', async () => {
      component.filteredOrganizations = [{ identifier: 'a', orgName: 'A' }]
      component.organizationCtrl.setValue('a')
      orgHieService.createMasterFrameWork.mockReturnValue(throwError(() => ({})))
      await component.createNewHierarchy()
      expect(snackbar.open).toHaveBeenCalledWith('Failed to create framework for A')
    })
  })

  it('checkloader should forward the state to loader service', () => {
    component.checkloader(true)
    expect(loaderService.changeLoaderState).toHaveBeenCalledWith(true)
  })

  describe('redirectOrg', () => {
    const event: any = { name: 'Org', additionalProperties: { orgId: 'o1' } }

    it('should navigate with state subOrgType for MDO L0', () => {
      roles.add('mdo_leader')
      component.orgReadData = { sbOrgType: 'ministry' }
      component.redirectOrg(event)
      expect(router.navigate).toHaveBeenCalledWith(['/app/home/roles/o1/users'], {
        queryParams: {
          currentDept: 'organisation',
          roleId: 'o1',
          depatName: 'Org',
          orgName: 'Org',
          tab: 'users',
          subOrgType: 'state',
        },
      })
    })

    it('should navigate with selected org type otherwise', () => {
      component.selectedOrgType = 'ministry'
      component.redirectOrg(event)
      const args: any = router.navigate.mock.calls[0][1]
      expect(args.queryParams.subOrgType).toBe('ministry')
    })
  })

  describe('downloadTemplate', () => {
    it('should return when no root org id', async () => {
      orgHieService.getRootOrgId.mockReturnValue('')
      await component.downloadTemplate()
      expect(orgHieService.downloadSampleTemplate).not.toHaveBeenCalled()
    })

    it('should download and save the file', async () => {
      await component.downloadTemplate()
      expect(orgHieService.saveDownloadedFile).toHaveBeenCalledWith('blob', 'org_hierarchy_sample_root1.xlsx')
      expect(snackbar.open).toHaveBeenCalledWith('Download successfully')
      expect(loaderService.changeLoaderState).toHaveBeenLastCalledWith(false)
    })

    it('should not show message when file is not saved', async () => {
      orgHieService.saveDownloadedFile.mockReturnValue(false)
      await component.downloadTemplate()
      expect(snackbar.open).not.toHaveBeenCalled()
    })

    it('should show api error message', async () => {
      orgHieService.downloadSampleTemplate.mockReturnValue(throwError(() => ({})))
      orgHieService.getErrorMessage.mockResolvedValue('download failed')
      await component.downloadTemplate()
      expect(snackbar.open).toHaveBeenCalledWith('download failed')
    })

    it('should show default error message', async () => {
      orgHieService.downloadSampleTemplate.mockReturnValue(throwError(() => ({})))
      await component.downloadTemplate()
      expect(snackbar.open).toHaveBeenCalledWith('Unable to download the template')
    })
  })

  describe('exportData', () => {
    it('should return when no root org id', async () => {
      orgHieService.getRootOrgId.mockReturnValue(null)
      await component.exportData()
      expect(orgHieService.exportFramework).not.toHaveBeenCalled()
    })

    it('should export using orgName', async () => {
      roles.add('mdo_leader')
      component.orgReadData = { sbOrgType: 'ministry', orgName: 'Org1' }
      await component.exportData()
      expect(orgHieService.saveDownloadedFile).toHaveBeenCalledWith('blob', 'org_hierarchy_export_root1.xlsx')
      expect(snackbar.open).toHaveBeenCalledWith('Exported successfully for Org1')
    })

    it('should export using channel', async () => {
      roles.add('mdo_leader')
      component.orgReadData = { sbOrgType: 'ministry', channel: 'ch' }
      await component.exportData()
      expect(snackbar.open).toHaveBeenCalledWith('Exported successfully for ch')
    })

    it('should export with empty name', async () => {
      roles.add('mdo_leader')
      component.orgReadData = { sbOrgType: 'ministry' }
      await component.exportData()
      expect(snackbar.open).toHaveBeenCalledWith('Exported successfully for ')
    })

    it('should not show message when response is empty', async () => {
      orgHieService.exportFramework.mockReturnValue(of(null))
      await component.exportData()
      expect(snackbar.open).not.toHaveBeenCalled()
    })

    it('should show api error message', async () => {
      orgHieService.exportFramework.mockReturnValue(throwError(() => ({})))
      orgHieService.getErrorMessage.mockResolvedValue('export failed')
      await component.exportData()
      expect(snackbar.open).toHaveBeenCalledWith('export failed')
    })

    it('should show default error message', async () => {
      orgHieService.exportFramework.mockReturnValue(throwError(() => ({})))
      await component.exportData()
      expect(snackbar.open).toHaveBeenCalledWith('Unable to export the hierarchy')
    })
  })

  describe('getselectedOrgData', () => {
    it('should return orgReadData for MDO L0', () => {
      roles.add('mdo_leader')
      component.orgReadData = { sbOrgType: 'state' }
      expect(component.getselectedOrgData()).toBe(component.orgReadData)
    })

    it('should return matching org from list', () => {
      component.allOrganizations = [{ identifier: 'a' }, { identifier: 'b' }]
      component.organizationCtrl.setValue('b')
      expect(component.getselectedOrgData()).toEqual({ identifier: 'b' })
    })

    it('should return null when nothing matches', () => {
      component.allOrganizations = [{ identifier: 'a' }]
      component.organizationCtrl.setValue('z')
      expect(component.getselectedOrgData()).toBeNull()
    })
  })

  describe('file upload', () => {
    const xlsxType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

    it('onFileSelected should ignore when no file', () => {
      const uploadSpy = jest.spyOn(component, 'uploadExcelFile')
      component.onFileSelected({ target: { files: [] } })
      expect(uploadSpy).not.toHaveBeenCalled()
    })

    it('onFileSelected should reject invalid file type', () => {
      const clearSpy = jest.spyOn(component, 'clearFileInput')
      component.onFileSelected({ target: { files: [{ type: 'text/plain', size: 10 }] } })
      expect(snackbar.open).toHaveBeenCalledWith('Please select a valid Excel file (.xlsx)', 'Close', { duration: 5000 })
      expect(clearSpy).toHaveBeenCalled()
    })

    it('onFileSelected should reject files larger than 5MB', () => {
      component.onFileSelected({ target: { files: [{ type: xlsxType, size: 6 * 1024 * 1024 }] } })
      expect(snackbar.open).toHaveBeenCalledWith('File size should not exceed 5MB', 'Close', { duration: 5000 })
    })

    it('onFileSelected should upload valid file', () => {
      const uploadSpy = jest.spyOn(component, 'uploadExcelFile').mockResolvedValue(undefined)
      const file: any = { type: xlsxType, size: 100 }
      component.onFileSelected({ target: { files: [file] } })
      expect(uploadSpy).toHaveBeenCalledWith(file)
    })

    it('isValidExcelFile should validate type', () => {
      expect(component.isValidExcelFile({ type: xlsxType })).toBe(true)
      expect(component.isValidExcelFile({ type: 'text/csv' })).toBe(false)
    })

    it('uploadExcelFile should return when no root org id', async () => {
      orgHieService.getRootOrgId.mockReturnValue('')
      await component.uploadExcelFile(new File(['x'], 'a.xlsx'))
      expect(orgHieService.uploadFreameworkTemplate).not.toHaveBeenCalled()
    })

    it('uploadExcelFile should show success message', async () => {
      component.fileInput = { nativeElement: { value: 'path' } }
      await component.uploadExcelFile(new File(['x'], 'a.xlsx'))
      expect(snackbar.open).toHaveBeenCalledWith('File uploaded successfully. Please check after 5 minutes for the results.')
      expect(component.bulkUploadRefresh).toBe(false)
      expect(component.fileInput.nativeElement.value).toBe('')
    })

    it('uploadExcelFile should show errmsg on failure response', async () => {
      orgHieService.isBulkUploadSuccess.mockReturnValue(false)
      orgHieService.uploadFreameworkTemplate.mockReturnValue(of({ params: { errmsg: 'bad file' } }))
      await component.uploadExcelFile(new File(['x'], 'a.xlsx'))
      expect(snackbar.open).toHaveBeenCalledWith('bad file')
    })

    it('uploadExcelFile should show errMsg on failure response', async () => {
      orgHieService.isBulkUploadSuccess.mockReturnValue(false)
      orgHieService.uploadFreameworkTemplate.mockReturnValue(of({ params: { errMsg: 'bad data' } }))
      await component.uploadExcelFile(new File(['x'], 'a.xlsx'))
      expect(snackbar.open).toHaveBeenCalledWith('bad data')
    })

    it('uploadExcelFile should show default message on failure response', async () => {
      orgHieService.isBulkUploadSuccess.mockReturnValue(false)
      orgHieService.uploadFreameworkTemplate.mockReturnValue(of(null))
      await component.uploadExcelFile(new File(['x'], 'a.xlsx'))
      expect(snackbar.open).toHaveBeenCalledWith('Unable to upload the file')
    })

    it('uploadExcelFile should show api error message', async () => {
      orgHieService.uploadFreameworkTemplate.mockReturnValue(throwError(() => ({})))
      orgHieService.getErrorMessage.mockResolvedValue('upload failed')
      await component.uploadExcelFile(new File(['x'], 'a.xlsx'))
      expect(snackbar.open).toHaveBeenCalledWith('upload failed')
    })

    it('uploadExcelFile should show default api error message', async () => {
      orgHieService.uploadFreameworkTemplate.mockReturnValue(throwError(() => ({})))
      await component.uploadExcelFile(new File(['x'], 'a.xlsx'))
      expect(snackbar.open).toHaveBeenCalledWith('Unable to upload the file')
    })

    it('clearFileInput should not fail without fileInput', () => {
      component.fileInput = undefined
      expect(() => component.clearFileInput()).not.toThrow()
    })
  })

  describe('getOrgReadAndDetails', () => {
    it('should set org data, hierarchy and root org for an L0 org', async () => {
      orgHieService.getOrgReadData.mockReturnValue(of(successOrgRes({ id: 'org1', sbOrgType: 'ministry', rootOrgId: 'org1' })))
      orgHieService.readOrgHierarchy.mockReturnValue(of(successHierarchyRes({
        id: 1,
        childCount: '45',
        limit: '20',
        associations: [{ id: 2, childCount: '3' }, null, { id: null }],
        levels: [{ level: 2 }, { level: 1 }, { level: 'x' }, null],
      })))
      await component.getOrgReadAndDetails()
      expect(component.organisationHierarchyCreated).toBe(true)
      expect(component.orgReadData.id).toBe('org1')
      expect(component.orgHierarchyData).toEqual(expect.objectContaining({
        id: '1',
        childCount: 45,
        associations: [{ id: '2', childCount: 3 }],
        levels: [{ level: 1 }, { level: 2 }],
        offset: 0,
        limit: 20,
        hasMore: true,
      }))
      expect(component.parentOrgReadData).toBeNull()
      expect(component.organizationCtrl.value).toBe('org1')
      expect(loaderService.changeLoaderState).toHaveBeenLastCalledWith(false)
    })

    it('should use defaults for hierarchy without limit, children and levels', async () => {
      orgHieService.getOrgReadData.mockReturnValue(of(successOrgRes({ id: 'org1' })))
      orgHieService.readOrgHierarchy.mockReturnValue(of(successHierarchyRes({ id: 'h1', hasMore: false })))
      await component.getOrgReadAndDetails()
      expect(component.orgHierarchyData).toEqual(expect.objectContaining({
        id: 'h1',
        childCount: 0,
        associations: [],
        levels: [],
        limit: 20,
        hasMore: false,
      }))
      expect(component.organizationCtrl.value).toBeNull()
    })

    it('should read the L0 org for a child org', async () => {
      orgHieService.getOrgReadData.mockImplementation((req: any) => req.request.organisationId === 'l0'
        ? of(successOrgRes({ id: 'l0', ministryOrStateId: 'l0' }))
        : of(successOrgRes({ id: 'org1', ministryOrStateType: 'State', ministryOrStateId: 'l0' })))
      orgHieService.readOrgHierarchy.mockReturnValue(of({ params: { status: 'failed' } }))
      await component.getOrgReadAndDetails()
      expect(component.organisationHierarchyCreated).toBe(false)
      expect(component.orgHierarchyData).toBeNull()
      expect(component.parentOrgReadData).toEqual({ id: 'l0', ministryOrStateId: 'l0' })
      expect(component.organizationCtrl.value).toBe('l0')
    })

    it('should handle missing L0 org response', async () => {
      orgHieService.getOrgReadData.mockImplementation((req: any) => req.request.organisationId === 'l0'
        ? of(null)
        : of(successOrgRes({ id: 'org1', ministryOrStateType: 'ministry', ministryOrStateId: 'l0' })))
      await component.getOrgReadAndDetails()
      expect(component.parentOrgReadData).toBeNull()
      expect(component.organizationCtrl.value).toBeNull()
    })

    it('should treat missing ministryOrStateId as L0 org', async () => {
      orgHieService.getOrgReadData.mockReturnValue(of(successOrgRes({ id: 'org1', ministryOrStateType: 'ministry', rootOrgId: 'r1' })))
      await component.getOrgReadAndDetails()
      expect(component.organizationCtrl.value).toBe('r1')
    })

    it('should treat hierarchy without id as not loaded', async () => {
      orgHieService.getOrgReadData.mockReturnValue(of(successOrgRes({ id: 'org1' })))
      orgHieService.readOrgHierarchy.mockReturnValue(of(successHierarchyRes({})))
      await component.getOrgReadAndDetails()
      expect(component.organisationHierarchyCreated).toBe(true)
      expect(component.orgHierarchyData).toBeNull()
    })

    it('should set hierarchy created false when hierarchy api fails', async () => {
      orgHieService.getOrgReadData.mockReturnValue(of(successOrgRes({ id: 'org1' })))
      orgHieService.readOrgHierarchy.mockReturnValue(throwError(() => ({ status: 500 })))
      await component.getOrgReadAndDetails()
      expect(component.organisationHierarchyCreated).toBe(false)
      expect(component.orgHierarchyData).toBeNull()
    })

    it('should set hierarchy created false when params status is missing', async () => {
      orgHieService.getOrgReadData.mockReturnValue(of(successOrgRes({ id: 'org1' })))
      orgHieService.readOrgHierarchy.mockReturnValue(of({ params: {} }))
      await component.getOrgReadAndDetails()
      expect(component.organisationHierarchyCreated).toBe(false)
    })

    it('should show error when org read fails with errMsg', async () => {
      orgHieService.getOrgReadData.mockReturnValue(of({ error: { params: { errMsg: 'read failed' } } }))
      await component.getOrgReadAndDetails()
      expect(snackbar.open).toHaveBeenCalledWith('read failed')
      expect(component.orgReadData).toBeUndefined()
    })

    it('should stop silently when org read is not success', async () => {
      orgHieService.getOrgReadData.mockReturnValue(of({ params: {} }))
      await component.getOrgReadAndDetails()
      expect(snackbar.open).not.toHaveBeenCalled()
    })

    it('should show error when the api chain errors with errMsg', async () => {
      orgHieService.getOrgReadData.mockReturnValue(throwError(() => ({ error: { params: { errMsg: 'chain failed' } } })))
      await component.getOrgReadAndDetails()
      expect(snackbar.open).toHaveBeenCalledWith('chain failed')
      expect(loaderService.changeLoaderState).toHaveBeenLastCalledWith(false)
    })

    it('should not show snackbar when the api chain errors without errMsg', async () => {
      orgHieService.getOrgReadData.mockReturnValue(throwError(() => ({})))
      await component.getOrgReadAndDetails()
      expect(snackbar.open).not.toHaveBeenCalled()
    })
  })

  describe('openBulkUploadDialog', () => {
    let afterClosed$: Subject<any>

    beforeEach(() => {
      afterClosed$ = new Subject<any>()
      dialog.open.mockReturnValue({ afterClosed: () => afterClosed$ })
    })

    it('should open dialog and reload org details for MDO L0 on close', async () => {
      roles.add('mdo_leader')
      component.orgReadData = { sbOrgType: 'ministry' }
      const readSpy = jest.spyOn(component, 'getOrgReadAndDetails').mockResolvedValue(undefined)
      component.openBulkUploadDialog()
      expect(dialog.open).toHaveBeenCalled()
      expect(component.bulkUploadRefresh).toBe(true)
      afterClosed$.next('done')
      await Promise.resolve()
      await Promise.resolve()
      expect(readSpy).toHaveBeenCalled()
      expect(component.bulkUploadRefresh).toBe(false)
    })

    it('should reload the org list for non L0 on close', async () => {
      const listSpy = jest.spyOn(component, 'getCentenrOrStateList').mockResolvedValue(undefined)
      component.openBulkUploadDialog()
      afterClosed$.next(undefined)
      await Promise.resolve()
      await Promise.resolve()
      expect(listSpy).toHaveBeenCalledWith('state')
      expect(component.bulkUploadRefresh).toBe(false)
    })
  })
})
