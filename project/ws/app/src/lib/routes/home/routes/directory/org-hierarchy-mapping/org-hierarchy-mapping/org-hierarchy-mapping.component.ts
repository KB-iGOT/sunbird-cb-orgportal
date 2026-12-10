import { Component, OnInit, ViewChild, ElementRef, AfterViewInit } from '@angular/core'
import { FormControl } from '@angular/forms'
import { MatSelect } from '@angular/material/select'
import { MatSnackBar } from '@angular/material/snack-bar'
import { ActivatedRoute, Router } from '@angular/router'
import _ from 'lodash'
import { Subject, forkJoin, of } from 'rxjs'
import { switchMap, finalize, catchError, map } from 'rxjs/operators'
import { MatDialog } from '@angular/material/dialog'
import { BulkUploadOrgComponent } from '../../bulk-upload-org/bulk-upload-org.component'
import { OrgHierarchyService, ORG_HIERARCHY_PAGE_LIMIT } from '../../../../services/org-hierarchy.service'
import { environment } from '../../../../../../../../../../../src/environments/environment'
import { LoaderService } from '../../../../../../../../../../../src/app/services/loader.service'

@Component({
  selector: 'ws-app-org-hierarchy-mapping',
  templateUrl: './org-hierarchy-mapping.component.html',
  styleUrls: ['./org-hierarchy-mapping.component.scss'],
  standalone: false
})
export class OrgHierarchyMappingComponent implements OnInit, AfterViewInit {
  @ViewChild('singleSelect') singleSelect!: MatSelect
  @ViewChild('searchInput') searchInput!: ElementRef
  @ViewChild('fileInput') fileInput!: ElementRef

  orgTypeList = [
    { name: 'Center', value: 'ministry' },
    { name: 'State', value: 'state' },
  ]
  private destroy$ = new Subject<void>();
  bulkUploadRefresh: boolean = false
  /** First page of /org/v2/hierarchy/read for the logged in org, formatted for lib-tree-view */
  orgHierarchyData: any = null
  orgReadData: any
  allOrganizations = [];

  defaultOrgConfig = {
    config: [{
      index: 1,
      category: 'competencyarea',
      icon: 'person',
      color: '#F8B861',
      createBtnEnabled: false,
      iconEnabled: false,
      levelNameEdit: true,
      // categoryDisplayName: 'Competency Area',
      // labelName: 'Competency Area',
      enableManageOrganization: true,
      enableMoveConnection: true,
      enabaleRemoveConnection: true,
      enableThreeDot: true,
      showSearch: true,
      addOrgEnabled: true,
      enableInfoIcon: true
    }]
  }

  environmentVal: any = environment

  filteredOrganizations: any[] = [];
  selectedOrgType: string = 'state'; // Default selected organization type

  // Form controls
  public organizationCtrl: FormControl = new FormControl();
  public searchControl: FormControl = new FormControl();
  parentOrgReadData: any
  organisationHierarchyCreated: boolean = false

  constructor(
    private snackbar: MatSnackBar,
    private orgHieService: OrgHierarchyService,
    private loaderService: LoaderService,
    private router: Router,
    private activeRoute: ActivatedRoute,
    private dialog: MatDialog,
  ) { }

  get userRoles() {
    return _.get(this.activeRoute, 'snapshot.parent.data.configService.userRoles')
  }
  get orgId() {
    return _.get(this.activeRoute, 'snapshot.parent.data.configService.userProfile.rootOrgId')
  }

  ngOnInit() {
    // Initialize with all organizations
    this.filteredOrganizations = [...this.allOrganizations]
    this.getOrgReadAndDetails()
  }

  ngOnDestroy() {
    this.destroy$.next()
    this.destroy$.complete()
  }

  ngAfterViewInit() {
    // When the dropdown is opened, focus on the search input
    this.singleSelect?.openedChange.subscribe(opened => {
      if (opened) {
        setTimeout(() => {
          this.searchInput.nativeElement.focus()
        })
      } else {
        // Optional: Reset search when dropdown closes
        this.searchControl.setValue('')
      }
    })
  }

  filterOrganizations(value: string) {
    if (!value) {
      this.filteredOrganizations = [...this.allOrganizations]
      return
    }

    const filterValue = value.toLowerCase()
    this.filteredOrganizations = this.allOrganizations.filter((org: any) =>
      org.orgName.toLowerCase().includes(filterValue)
    )
  }

  orgSelected(event: any) {
    this.organizationCtrl.reset()
    if (event !== this.selectedOrgType) {
      this.selectedOrgType = event
      this.getCentenrOrStateList(this.selectedOrgType)
    }
  }

  async getCentenrOrStateList(orgType: string, value?: string) {
    let requestBody = {
      request: {
        filters: {
          status: 1,
          sbOrgType: '',
        },
        sort_by: {
          createdDate: "desc"
        },
        query: value || '',
        limit: 200,
        offset: 0,
        fields: [
          'identifier',
          'orgName',
          'description',
          'parentOrgName',
          'orgHierarchyFrameworkId',
          'orgHierarchyFrameworkStatus',
          'sbOrgType',
          'sbOrgSubType'
        ]
      }
    }
    if (orgType === 'ministry') {
      requestBody.request.filters.sbOrgType = 'ministry'
    } else if (orgType === 'state') {
      requestBody.request.filters.sbOrgType = 'state'
    }
    this.loaderService.changeLoaderState(true)
    const listRes = await this.orgHieService.getCenterOrStateList(requestBody).toPromise().catch(_err => {
      this.loaderService.changeLoaderState(false)
    })
    if (listRes && listRes.result && listRes.result.response &&
      listRes.result.response.content && listRes.result.response.content.length > 0
    ) {
      this.loaderService.changeLoaderState(false)
      this.allOrganizations = listRes.result.response.content
      this.filteredOrganizations = [...this.allOrganizations]
    } else {
      this.loaderService.changeLoaderState(false)
      this.allOrganizations = []
      this.filteredOrganizations = []
      // this.snackbar.open(`No organizations found for ${orgType}`)

    }
  }

  getOrgDetails(): any {
    if (!this.organizationCtrl.value ||
      (!this.checkIfMdoL0() &&
        !this.checkIfParentIsMdoL0() &&
        !this.filteredOrganizations?.length && !this.checkIfMdoL0Admin())) {
      return null
    }
    let selectedOrg: any
    if (this.checkIfMdoL0()) {
      selectedOrg = this.orgReadData
    } else if (!this.checkIfMdoL0() && this.checkIfMdoL0Admin()) {
      selectedOrg = this.orgReadData
    } else if (!this.checkIfMdoL0() && this.checkIfParentIsMdoL0()) {
      selectedOrg = this.parentOrgReadData
    } else {
      selectedOrg = this.filteredOrganizations.find(organization =>
        organization.identifier === this.organizationCtrl.value
      ) || null
    }
    return selectedOrg
  }

  hasOrgHierarchyFrameworkId(): boolean {
    if (!this.organizationCtrl?.value) {
      return false
    }
    let selectedOrg: any
    if (this.checkIfMdoL0()) {
      selectedOrg = this.orgReadData
    } else if (!this.checkIfMdoL0() && this.checkIfMdoL0Admin()) {
      selectedOrg = this.orgReadData
    } else if (!this.checkIfMdoL0() && this.checkIfParentIsMdoL0()) {
      selectedOrg = this.parentOrgReadData
    } else {
      selectedOrg = this.filteredOrganizations.find(org => org.identifier === this.organizationCtrl.value)
    }
    return !!selectedOrg?.id && this.organisationHierarchyCreated
  }

  cancelHierarchyCreation() {
    this.organizationCtrl.reset()
    this.filteredOrganizations = [...this.allOrganizations]
    this.singleSelect?.close()
  }

  async createNewHierarchy() {
    const selectedOrg = (this.checkIfMdoL0()) ? this.orgReadData : this.getOrgDetails()
    if (selectedOrg) {
      const requestBody = {
        frameworkName: `org_hierarchy`,
        identifier: (this.checkIfMdoL0()) ? selectedOrg.id : selectedOrg.identifier
      }
      this.loaderService.changeLoaderState(true)
      const createFrameworkData = await this.orgHieService.createMasterFrameWork(requestBody).toPromise().catch(_err => {
        this.loaderService.changeLoaderState(false)
        if (_err && _err.error && _err.error.params && _err.error.params.errMsg) {
          this.snackbar.open(`${_err.error.params.errMsg}`)
          this.cancelHierarchyCreation()
        }
      })
      if (createFrameworkData && createFrameworkData.result && createFrameworkData.result.framework) {
        this.cancelHierarchyCreation()
        setTimeout(() => {
          this.loaderService.changeLoaderState(false)
          if (!this.checkIfMdoL0()) {
            this.getCentenrOrStateList(this.selectedOrgType)
            this.organizationCtrl.setValue(selectedOrg.identifier)
          }
          this.snackbar.open(`Framework created successfully for ${selectedOrg.orgName}`)
        }, 2000)
      } else {
        this.loaderService.changeLoaderState(false)
        this.snackbar.open(`Failed to create framework for ${selectedOrg.orgName}`)
      }
    }
  }

  checkloader($event: boolean) {
    this.loaderService.changeLoaderState($event)
  }

  redirectOrg(event: any) {
    this.router.navigate([`/app/home/roles/${event.additionalProperties.orgId}/users`], {
      queryParams:
      {
        currentDept: 'organisation',
        roleId: event.additionalProperties.orgId,
        depatName: event.name,
        orgName: event.name,
        tab: 'users',
        // subOrgType: !this.isAllowed(this.allowedCreateRoles) ? 'ministry' : role.data.type ? role.data.type : 'cbp-providers'
        // subOrgType: !this.isAllowed(this.allowedCreateRoles) ? 'ministry' : role.data.type ? role.data.type : 'ministry'
        subOrgType: (this.checkIfMdoL0()) ? 'state' : this.selectedOrgType
      }
    })
  }

  /** Downloads the sample bulk link file (GET /org/v2/hierarchy/bulk/link/{rootOrgId}/sample) */
  async downloadTemplate() {
    const selectedOrg: any = this.getselectedOrgData()
    const rootOrgId = this.orgHieService.getRootOrgId(selectedOrg)
    if (!rootOrgId) {
      return
    }
    this.loaderService.changeLoaderState(true)
    try {
      const res = await this.orgHieService.downloadSampleTemplate(rootOrgId).toPromise()
      if (res && this.orgHieService.saveDownloadedFile(res, `org_hierarchy_sample_${rootOrgId}.xlsx`)) {
        this.snackbar.open(`Download successfully`)
      }
    } catch (err) {
      this.snackbar.open((await this.orgHieService.getErrorMessage(err)) || 'Unable to download the template')
    } finally {
      this.loaderService.changeLoaderState(false)
    }
  }

  /** Exports the current hierarchy (GET /org/v2/hierarchy/bulk/link/{rootOrgId}/export) */
  async exportData() {
    const selectedOrg: any = this.getselectedOrgData()
    const rootOrgId = this.orgHieService.getRootOrgId(selectedOrg)
    if (!rootOrgId) {
      return
    }
    this.loaderService.changeLoaderState(true)
    try {
      const res = await this.orgHieService.exportFramework(rootOrgId).toPromise()
      if (res && this.orgHieService.saveDownloadedFile(res, `org_hierarchy_export_${rootOrgId}.xlsx`)) {
        this.snackbar.open(`Exported successfully for ${selectedOrg.orgName || selectedOrg.channel || ''}`)
      }
    } catch (err) {
      this.snackbar.open((await this.orgHieService.getErrorMessage(err)) || 'Unable to export the hierarchy')
    } finally {
      this.loaderService.changeLoaderState(false)
    }
  }

  getselectedOrgData() {
    if (this.checkIfMdoL0()) {
      return this.orgReadData
    } else {
      if (this.allOrganizations.filter((v: any) => v.identifier === this.organizationCtrl.value).length) {
        return this.allOrganizations.filter((v: any) => v.identifier === this.organizationCtrl.value)[0]
      }
    }
    return null
  }

  onFileSelected(event: any) {
    const file = event.target.files[0]
    if (file) {
      // Validate file type
      if (!this.isValidExcelFile(file)) {
        this.showMessage('Please select a valid Excel file (.xlsx)')
        this.clearFileInput()
        return
      }

      // Check file size (limit to 5MB)
      if (file.size > 5 * 1024 * 1024) {
        this.showMessage('File size should not exceed 5MB')
        this.clearFileInput()
        return
      }
      this.uploadExcelFile(file)
    }
  }

  isValidExcelFile(file: File): boolean {
    const allowedTypes = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
    console.log('File type: ', allowedTypes)
    return allowedTypes.includes(file.type)
  }

  /** Uploads a bulk link file (POST /org/v2/hierarchy/bulk/link/{rootOrgId}) */
  async uploadExcelFile(file: File) {
    const rootOrgId = this.orgHieService.getRootOrgId(this.getselectedOrgData())
    if (!rootOrgId) {
      return
    }
    const formData = new FormData()
    formData.append('file', file)
    this.loaderService.changeLoaderState(true)
    this.bulkUploadRefresh = true
    try {
      const uploadFileRes = await this.orgHieService.uploadFreameworkTemplate(formData, rootOrgId).toPromise()
      if (this.orgHieService.isBulkUploadSuccess(uploadFileRes)) {
        this.snackbar.open(`File uploaded successfully. Please check after 5 minutes for the results.`)
      } else {
        this.snackbar.open((uploadFileRes?.params?.errmsg || uploadFileRes?.params?.errMsg) || 'Unable to upload the file')
      }
    } catch (err) {
      this.snackbar.open((await this.orgHieService.getErrorMessage(err)) || 'Unable to upload the file')
    } finally {
      this.loaderService.changeLoaderState(false)
      this.bulkUploadRefresh = false
      this.clearFileInput()
    }
  }

  clearFileInput() {
    if (this.fileInput) {
      this.fileInput.nativeElement.value = ''
    }
  }

  showMessage(message: string) {
    this.snackbar.open(message, 'Close', {
      duration: 5000,
    })
  }

  checkIfMdoL0() {
    const userRoles = this.orgHieService.getUserRoles()
    return ((this.orgReadData?.sbOrgType?.toLowerCase() === 'ministry' ||
      this.orgReadData?.sbOrgType?.toLowerCase() === 'state') && userRoles.has('mdo_leader'))
  }

  checkIfMdoL0Admin() {
    const userRoles = this.orgHieService.getUserRoles()
    return ((this.orgReadData?.sbOrgType?.toLowerCase() === 'ministry' ||
      this.orgReadData?.sbOrgType?.toLowerCase() === 'state') && userRoles.has('mdo_admin'))
  }

  checkIfParentIsMdoL0() {
    return (this.parentOrgReadData?.sbOrgType?.toLowerCase() === 'ministry' ||
      this.parentOrgReadData?.sbOrgType?.toLowerCase() === 'state')
  }

  /**
   * Reads the logged in org (org/v1/read) and its hierarchy (POST /org/v2/hierarchy/read/{orgId}) in parallel.
   * The hierarchy API only needs the org id, so the same call is made for an L0 (ministry / state) org and for a
   * child org (its tree starts at the child org). The formatted first page is passed to lib-tree-view, which loads
   * further pages on scroll and runs the column searches itself.
   * The L0 org is still read for a child org: the page needs it for the role checks and as the tree's root org.
   * Resolves once everything is loaded (or failed).
   */
  getOrgReadAndDetails(): Promise<void> {
    this.orgHierarchyData = null
    this.loaderService.changeLoaderState(true)
    return new Promise<void>(resolve => {
      forkJoin({
        orgRes: this.orgHieService.getOrgReadData({ request: { organisationId: this.orgId } }),
        // the tree can still read the hierarchy itself, so a failure here is not fatal
        hierarchyRes: this.orgHieService.readOrgHierarchy(this.orgId, {
          query: '', offset: 0, limit: ORG_HIERARCHY_PAGE_LIMIT, countDescendants: false, levelRequired: true,
        }).pipe(catchError(() => of(null))),
      }).pipe(
        switchMap(({ orgRes, hierarchyRes }) => {
          // hierarchyRes is null when the call fails (non-2xx is caught above), so a body here means HTTP 200
          this.organisationHierarchyCreated = !!(hierarchyRes && hierarchyRes.params
            && (hierarchyRes.params.status || '').toUpperCase() === 'SUCCESS')
          if (!(orgRes && orgRes.params && (orgRes.params.status || '').toLowerCase() === 'success' && orgRes.result?.response)) {
            if (orgRes?.error?.params?.errMsg) {
              this.snackbar.open(`${orgRes.error.params.errMsg}`)
            }
            return of(null)
          }
          this.orgReadData = orgRes.result.response
          this.orgHierarchyData = this.formatOrgHierarchy(hierarchyRes)
          // a child org of a ministry / state: read its L0 org
          const l0OrgId = this.isUnderMinistryOrState(this.orgReadData) ? this.orgReadData.ministryOrStateId || '' : ''
          const l0Org$ = l0OrgId
            ? this.orgHieService.getOrgReadData({ request: { organisationId: l0OrgId } }).pipe(map((res: any) => res?.result?.response || null))
            : of(null)
          return l0Org$.pipe(map((l0Org: any) => ({ l0OrgId, l0Org })))
        }),
        finalize(() => {
          this.loaderService.changeLoaderState(false)
          resolve()
        })
      ).subscribe({
        next: (data: { l0OrgId: string, l0Org: any } | null) => {
          if (!data) {
            return
          }
          this.parentOrgReadData = data.l0Org
          const selectedOrgId = data.l0OrgId ? data.l0Org?.ministryOrStateId : this.orgReadData.rootOrgId
          if (selectedOrgId) {
            this.organizationCtrl.setValue(selectedOrgId)
          }
        },
        error: (err: any) => {
          console.error('Error in API chain:', err)
          if (err?.error?.params?.errMsg) {
            this.snackbar.open(`${err.error.params.errMsg}`)
          }
        }
      })
    })
  }

  private isUnderMinistryOrState(org: any): boolean {
    const type = (org?.ministryOrStateType || '').toLowerCase()
    return type === 'ministry' || type === 'state'
  }

  /**
   * Formats the /org/v2/hierarchy/read response into the first page lib-tree-view expects
   * (the org, its levels and one page of its children). Returns null when the read failed.
   * `offset` is the 0 based page index; there are more pages while childCount > (offset + 1) * limit,
   * unless the API says otherwise through hasMore.
   */
  private formatOrgHierarchy(res: any): any {
    const result = res && res.params && (res.params.status || '').toUpperCase() === 'SUCCESS' ? res.result : null
    if (!result || result.id === undefined || result.id === null) {
      return null
    }
    const offset = 0
    const limit = Number(result.limit) > 0 ? Number(result.limit) : ORG_HIERARCHY_PAGE_LIMIT
    const childCount = Number(result.childCount) || 0
    return {
      ...result,
      id: String(result.id),
      childCount,
      associations: (result.associations || [])
        .filter((org: any) => org && org.id !== undefined && org.id !== null)
        .map((org: any) => ({ ...org, id: String(org.id), childCount: Number(org.childCount) || 0 })),
      levels: _.sortBy((result.levels || []).filter((lvl: any) => lvl && typeof lvl.level === 'number'), 'level'),
      offset,
      limit,
      hasMore: typeof result.hasMore === 'boolean' ? result.hasMore : childCount > (offset + 1) * limit,
    }
  }

  openBulkUploadDialog() {
    const bulkUploadConfig = {
      mainHeading: '',
      sampleFileDownloadInstructuons: {
        title: 'Open & follow these instruction',
        instructions: [
          'Keep the row of the items you wish to process',
          'Keep the row of the items you wish to process',
          'Delete the entire row you donot intend to process'
        ],
      },
      sampleFileDownloadText: 'Download Sample File',
      supportedFileTypeText2: '',
      supportedFileTypeText: 'XLSX',
      maxFileSizeText: '100 MB',
      frameworkData: this.getselectedOrgData(),
    }
    this.bulkUploadRefresh = true
    const dialogRef = this.dialog.open(BulkUploadOrgComponent, {
      data: { bulkUploadConfig },
      position: { top: '60px' },
      height: '80%',
      width: '65%',
      panelClass: 'org-bulk-upload-dialog',
      maxWidth: '100vw',
      maxHeight: '100vh',
      autoFocus: false,
    })
    dialogRef.afterClosed().subscribe(async result => {
      if (this.checkIfMdoL0()) {
        await this.getOrgReadAndDetails()
      } else {
        await this.getCentenrOrStateList(this.selectedOrgType)
      }
      this.bulkUploadRefresh = false
      console.log('The dialog was closed', result)
    })
  }

}