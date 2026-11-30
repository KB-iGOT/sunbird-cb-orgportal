import { HttpClient, HttpResponse } from '@angular/common/http'
import { Injectable } from '@angular/core'
import { Observable } from 'rxjs'
import * as fileSaver from 'file-saver'

const API_END_POINTS = {
  ORG_V1_Search: '/apis/proxies/v8/org/v1/search',
  CREATE_FRAMEWORK: 'apis/proxies/v8/org/framework/v1/create',
  DOWNLOAD_FILE_LOG: '/apis/proxies/v8/organisation/v1/hierarchy/download/file/',
  ORG_READ: '/apis/proxies/v8/org/v1/read',
  BULKUPLOAD_PROGRESS: '/apis/proxies/v8/organisation/v1/hierarchy/progress/details/bulkUpload/',
  ORG_USER_LIST_V1: '/apis/proxies/v8/user/v1/search',
  ORG_HIERARCHY_READ_V2: '/apis/proxies/v8/org/v2/hierarchy/read/',
  ORG_HIERARCHY_BULK_LINK_BASE: '/apis/proxies/v8/org/v2/hierarchy/bulk/link',
  DOWNLOAD_SAMPLE_TEMPLATE: (rootOrgId: string) => `${API_END_POINTS.ORG_HIERARCHY_BULK_LINK_BASE}/${rootOrgId}/sample`,
  DOWNLOAD_FRAMEWORK_TEMPLATE: (rootOrgId: string) => `${API_END_POINTS.ORG_HIERARCHY_BULK_LINK_BASE}/${rootOrgId}/export`,
  BULKUPLOAD_FRAMEWORK: (rootOrgId: string) => `${API_END_POINTS.ORG_HIERARCHY_BULK_LINK_BASE}/${rootOrgId}`,
}

/** Page size of POST /org/v2/hierarchy/read (same as the tree-hierarchy library) */
export const ORG_HIERARCHY_PAGE_LIMIT = 20

export interface IOrgHierarchyReadRequest {
  /** search text; empty string when not searching */
  query?: string
  limit?: number
  /** 0 based page index */
  offset?: number
  countDescendants?: boolean
  levelRequired?: boolean
}

@Injectable({
  providedIn: 'root'
})
export class OrgHierarchyService {

  configService: any
  orgData: any
  parentOrgData: any
  userRoles: any

  constructor(private http: HttpClient) { }

  getCenterOrStateList(request: any): Observable<any> {
    return this.http.post<any>(API_END_POINTS.ORG_V1_Search, request)
  }

  createMasterFrameWork(request: any): Observable<any> {
    return this.http.post<any>(
      `${API_END_POINTS.CREATE_FRAMEWORK}?masterFrameworkName=${request.frameworkName}&orgId=${request.identifier}`,
      {}
    )
  }

  downloadFileLog(fileName: string): Observable<any> {
    return this.http.get(`${API_END_POINTS.DOWNLOAD_FILE_LOG}${fileName}`)
  }

  /** GET /org/v2/hierarchy/bulk/link/{rootOrgId}/sample: sample bulk link file of the L0 org */
  downloadSampleTemplate(rootOrgId: string): Observable<HttpResponse<Blob>> {
    return this.http.get(API_END_POINTS.DOWNLOAD_SAMPLE_TEMPLATE(encodeURIComponent(rootOrgId)), { responseType: 'blob', observe: 'response' })
  }

  /** GET /org/v2/hierarchy/bulk/link/{rootOrgId}/export: current hierarchy of the L0 org as a bulk link file */
  exportFramework(rootOrgId: string): Observable<HttpResponse<Blob>> {
    return this.http.get(API_END_POINTS.DOWNLOAD_FRAMEWORK_TEMPLATE(encodeURIComponent(rootOrgId)), { responseType: 'blob', observe: 'response' })
  }

  /** POST /org/v2/hierarchy/bulk/link/{rootOrgId}: uploads a bulk link file (form data with `file`) */
  uploadFreameworkTemplate(request: FormData, rootOrgId: string): Observable<any> {
    return this.http.post<any>(API_END_POINTS.BULKUPLOAD_FRAMEWORK(encodeURIComponent(rootOrgId)), request)
  }

  /** rootOrgId used by the bulk link APIs: the org's identifier */
  getRootOrgId(org: any): string {
    return (org && (org.identifier || org.id)) || ''
  }

  /** true when a bulk link upload was accepted */
  isBulkUploadSuccess(res: any): boolean {
    const status = ((res && res.params && res.params.status) || '').toLowerCase()
    return status === 'success' || status === 'successful' || !!(res && res.result && res.result.fileName)
  }

  /** Saves a downloaded file, named from the Content-Disposition header when the server sends one */
  saveDownloadedFile(res: HttpResponse<Blob>, fallbackFileName: string): boolean {
    if (!res || !res.body) {
      return false
    }
    const disposition = res.headers ? res.headers.get('Content-Disposition') : null
    const match = disposition ? /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition) : null
    const fileName = match ? decodeURIComponent(match[1]) : fallbackFileName
    fileSaver.saveAs(res.body, fileName)
    return true
  }

  /** Error message of a failed request; blob (file download) error bodies are parsed as JSON */
  async getErrorMessage(err: any): Promise<string> {
    let body = err && err.error
    if (typeof Blob !== 'undefined' && body instanceof Blob) {
      try {
        body = JSON.parse(await this.readBlobAsText(body))
      } catch {
        body = null
      }
    }
    const params = body && body.params
    return (params && (params.errMsg || params.errmsg)) || ''
  }

  private readBlobAsText(blob: Blob): Promise<string> {
    if (typeof (blob as any).text === 'function') {
      return blob.text()
    }
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(blob)
    })
  }

  getOrgReadData(request: any): Observable<any> {
    return this.http.post<any>(API_END_POINTS.ORG_READ, request)
  }

  /** POST /org/v2/hierarchy/read/{orgId}: the org with one page of its direct children (associations) */
  readOrgHierarchy(orgId: string, page: IOrgHierarchyReadRequest = {}): Observable<any> {
    const requestBody = {
      request: {
        query: (page.query || '').trim(),
        limit: page.limit || ORG_HIERARCHY_PAGE_LIMIT,
        offset: page.offset || 0,
        countDescendants: !!page.countDescendants,
        levelRequired: !!page.levelRequired,
      },
    }
    return this.http.post<any>(`${API_END_POINTS.ORG_HIERARCHY_READ_V2}${encodeURIComponent(orgId)}`, requestBody)
  }

  getBulkuploadProgress(framework: string): Observable<any> {
    return this.http.get<any>(`${API_END_POINTS.BULKUPLOAD_PROGRESS}${framework}`)
  }

  getOrgUserListV1(requestBody: any): Observable<any> {
    return this.http.post<any>(`${API_END_POINTS.ORG_USER_LIST_V1}`, requestBody)
  }

  setConfigService(configService: any): void {
    this.configService = configService
  }

  getConfigService(): any {
    return this.configService
  }

  setOrgData(orgData: any): void {
    this.orgData = orgData
  }

  getOrgData(): any {
    return this.orgData
  }

  setParentOrgData(parentOrgData: any): void {
    this.parentOrgData = parentOrgData
  }

  getParentOrgData(): any {
    return this.parentOrgData
  }

  setUserRoles(roles: any): void {
    this.userRoles = roles
  }

  getUserRoles(): any {
    return this.userRoles
  }
}
