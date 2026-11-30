import { Component, Inject, OnInit } from '@angular/core'
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog'
import { MatSnackBar } from '@angular/material/snack-bar'
import { OrgHierarchyService } from '../../../services/org-hierarchy.service'
import { GlobalEventsService } from '../../../../../../../../../../src/app/services/global-events.service'

@Component({
    selector: 'ws-app-bulk-upload-org',
    templateUrl: './bulk-upload-org.component.html',
    styleUrls: ['./bulk-upload-org.component.scss'],
    standalone: false
})
export class BulkUploadOrgComponent implements OnInit {

  bulkUploadConfig!: any
  lastUploadList!: any[]

  constructor(
    public dialogRef: MatDialogRef<BulkUploadOrgComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private orgHieService: OrgHierarchyService,
    private loaderService: GlobalEventsService,
    private snackbar: MatSnackBar,
  ) {

  }

  ngOnInit() {
    this.bulkUploadConfig = this.data.bulkUploadConfig || {}
    if (this.bulkUploadConfig) {
      this.getBulkuploadPrgressData()
    }
  }

  /** rootOrgId (identifier) of the org whose hierarchy is uploaded */
  get rootOrgId(): string {
    return this.orgHieService.getRootOrgId(this.bulkUploadConfig && this.bulkUploadConfig.frameworkData)
  }

  /** Downloads the sample bulk link file (GET /org/v2/hierarchy/bulk/link/{rootOrgId}/sample) */
  async handleDownloadSampleFile() {
    const rootOrgId = this.rootOrgId
    if (!rootOrgId) {
      return
    }
    this.loaderService.setLoaderState(true)
    try {
      const res = await this.orgHieService.downloadSampleTemplate(rootOrgId).toPromise()
      if (res && this.orgHieService.saveDownloadedFile(res, `org_hierarchy_sample_${rootOrgId}.xlsx`)) {
        this.snackbar.open(`Download successfully`)
      }
    } catch (err) {
      this.snackbar.open((await this.orgHieService.getErrorMessage(err)) || 'Unable to download the sample file')
    } finally {
      this.loaderService.setLoaderState(false)
    }
  }

  handleFileClick(event: any): void {
    event.target.value = ''
  }

  onFileSelected(event: any) {
    const file = event.target.files[0]
    if (file) {
      // Validate file type
      if (!this.isValidExcelFile(file)) {
        this.showMessage('Please select a valid Excel file (.xlsx)')
        return
      }

      // Check file size (limit to 5MB)
      if (file.size > 5 * 1024 * 1024) {
        this.showMessage('File size should not exceed 5MB')
        return
      }
      this.uploadExcelFile(file)
    }
  }

  /** Uploads a bulk link file (POST /org/v2/hierarchy/bulk/link/{rootOrgId}) */
  async uploadExcelFile(file: File) {
    const rootOrgId = this.rootOrgId
    if (!rootOrgId) {
      return
    }
    const formData = new FormData()
    formData.append('file', file)
    this.loaderService.setLoaderState(true)
    let uploaded = false
    try {
      const uploadFileRes = await this.orgHieService.uploadFreameworkTemplate(formData, rootOrgId).toPromise()
      uploaded = this.orgHieService.isBulkUploadSuccess(uploadFileRes)
      if (uploaded) {
        this.snackbar.open(`File uploaded successfully. Please check after 5 minutes for the results.`)
      } else {
        this.snackbar.open((uploadFileRes?.params?.errmsg || uploadFileRes?.params?.errMsg) || 'Unable to upload the file')
      }
    } catch (err) {
      this.snackbar.open((await this.orgHieService.getErrorMessage(err)) || 'Unable to upload the file')
    } finally {
      this.loaderService.setLoaderState(false)
    }
    if (uploaded) {
      this.getBulkuploadPrgressData()
    }
  }

  showMessage(message: string) {
    this.snackbar.open(message, 'Close', {
      duration: 5000,
    })
  }

  isValidExcelFile(file: File): boolean {
    const allowedTypes = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
    console.log('File type: ', allowedTypes)
    return allowedTypes.includes(file.type)
  }

  getBulkuploadPrgressData() {
    this.loaderService.setLoaderState(true)
    const orgId = this.bulkUploadConfig.frameworkData.orgHierarchyFrameworkId.split(`_`)[0]
    this.orgHieService.getBulkuploadProgress((orgId) ? orgId : '').subscribe(
      (res: any) => {
        this.loaderService.setLoaderState(false)
        if (res && res.params && res.params.status?.toLowerCase() === 'successful') {
          this.lastUploadList = res.result.content
        } else {
          this.lastUploadList = []
          this.snackbar.open('No progress data found')
        }
      },
      (_err: any) => {
        this.lastUploadList = []
        this.loaderService.setLoaderState(false)
        this.snackbar.open('Error fetching progress data')
      }
    )
  }

  handleDownloadFile(item: any) {
    if (item && item.fileName) {
      this.loaderService.setLoaderState(true)
      this.orgHieService.downloadFileLog(item.fileName).subscribe(
        (res: any) => {
          this.loaderService.setLoaderState(false)
          const blob = new Blob([res], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
          const url = window.URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = item.fileName
          a.click()
          window.URL.revokeObjectURL(url)
        },
        (_err: any) => {
          this.loaderService.setLoaderState(false)
          this.snackbar.open('Error downloading file')
        }
      )
    } else {
      this.snackbar.open('No file name provided for download')
    }
  }

}
