import { HttpHeaders, HttpResponse } from '@angular/common/http'
import { of } from 'rxjs'
import * as fileSaver from 'file-saver'

import { ORG_HIERARCHY_PAGE_LIMIT, OrgHierarchyService } from './org-hierarchy.service'

jest.mock('file-saver', () => ({ saveAs: jest.fn() }))

const BULK_LINK_URL = '/apis/proxies/v8/org/v2/hierarchy/bulk/link/'

describe('OrgHierarchyService', () => {
  let service: OrgHierarchyService
  let http: any
  const saveAs: any = (fileSaver as any).saveAs

  beforeEach(() => {
    jest.clearAllMocks()
    http = {
      get: jest.fn().mockReturnValue(of({})),
      post: jest.fn().mockReturnValue(of({})),
    }
    service = new OrgHierarchyService(http as any)
  })

  it('should be created', () => {
    expect(service).toBeTruthy()
  })

  describe('org apis', () => {
    it('getCenterOrStateList should post the search request', () => {
      const request: any = { filters: {} }
      service.getCenterOrStateList(request)
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/org/v1/search', request)
    })

    it('createMasterFrameWork should post with the framework name and org id', () => {
      service.createMasterFrameWork({ frameworkName: 'fw', identifier: 'org1' })
      expect(http.post).toHaveBeenCalledWith('apis/proxies/v8/org/framework/v1/create?masterFrameworkName=fw&orgId=org1', {})
    })

    it('downloadFileLog should get the file log', () => {
      service.downloadFileLog('log.xlsx')
      expect(http.get).toHaveBeenCalledWith('/apis/proxies/v8/organisation/v1/hierarchy/download/file/log.xlsx')
    })

    it('getOrgReadData should post the read request', () => {
      const request: any = { request: { id: 'org1' } }
      service.getOrgReadData(request)
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/org/v1/read', request)
    })

    it('getBulkuploadProgress should get the progress of the framework', () => {
      service.getBulkuploadProgress('fw1')
      expect(http.get).toHaveBeenCalledWith('/apis/proxies/v8/organisation/v1/hierarchy/progress/details/bulkUpload/fw1')
    })

    it('getOrgUserListV1 should post the user search request', () => {
      const request: any = { request: { filters: {} } }
      service.getOrgUserListV1(request)
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/user/v1/search', request)
    })
  })

  describe('readOrgHierarchy', () => {
    it('should post the default page when no page is given', () => {
      service.readOrgHierarchy('org 1')
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/org/v2/hierarchy/read/org%201', {
        request: {
          query: '',
          limit: ORG_HIERARCHY_PAGE_LIMIT,
          offset: 0,
          countDescendants: false,
          levelRequired: false,
        },
      })
    })

    it('should post the given page', () => {
      service.readOrgHierarchy('org1', { query: '  abc ', limit: 5, offset: 2, countDescendants: true, levelRequired: true })
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/org/v2/hierarchy/read/org1', {
        request: { query: 'abc', limit: 5, offset: 2, countDescendants: true, levelRequired: true },
      })
    })
  })

  describe('bulk link (v2)', () => {
    it('should GET the sample file of the root org as a blob', () => {
      service.downloadSampleTemplate('org1')
      expect(http.get).toHaveBeenCalledWith(`${BULK_LINK_URL}org1/sample`, { responseType: 'blob', observe: 'response' })
    })

    it('should GET the export file of the root org as a blob', () => {
      service.exportFramework('org1')
      expect(http.get).toHaveBeenCalledWith(`${BULK_LINK_URL}org1/export`, { responseType: 'blob', observe: 'response' })
    })

    it('should POST the upload form data to the root org', () => {
      const formData = new FormData()
      service.uploadFreameworkTemplate(formData, 'org1')
      expect(http.post).toHaveBeenCalledWith(`${BULK_LINK_URL}org1`, formData)
    })

    it('should use the identifier (or id) as rootOrgId', () => {
      expect(service.getRootOrgId({ identifier: 'a', id: 'b' })).toBe('a')
      expect(service.getRootOrgId({ id: 'b' })).toBe('b')
      expect(service.getRootOrgId(null)).toBe('')
    })

    it('should treat a SUCCESS status or a returned fileName as a successful upload', () => {
      expect(service.isBulkUploadSuccess({ params: { status: 'SUCCESS' } })).toBe(true)
      expect(service.isBulkUploadSuccess({ params: { status: 'successful' } })).toBe(true)
      expect(service.isBulkUploadSuccess({ result: { fileName: 'f.xlsx' } })).toBe(true)
      expect(service.isBulkUploadSuccess({ params: { status: 'FAILED' } })).toBe(false)
      expect(service.isBulkUploadSuccess(null)).toBe(false)
    })

    it('should save the file with the Content-Disposition name, else the fallback name', () => {
      const body = new Blob(['x'])
      const headers = new HttpHeaders({ 'Content-Disposition': 'attachment; filename="hierarchy.xlsx"' })
      expect(service.saveDownloadedFile(new HttpResponse({ body, headers }), 'fallback.xlsx')).toBe(true)
      expect(saveAs).toHaveBeenLastCalledWith(body, 'hierarchy.xlsx')
      service.saveDownloadedFile(new HttpResponse({ body }), 'fallback.xlsx')
      expect(saveAs).toHaveBeenLastCalledWith(body, 'fallback.xlsx')
      expect(service.saveDownloadedFile(new HttpResponse<Blob>({ body: null }), 'fallback.xlsx')).toBe(false)
    })

    it('should use the fallback name when the response has no headers', () => {
      const body = new Blob(['x'])
      const res: any = { body, headers: null }
      expect(service.saveDownloadedFile(res, 'fallback.xlsx')).toBe(true)
      expect(saveAs).toHaveBeenLastCalledWith(body, 'fallback.xlsx')
      expect(service.saveDownloadedFile(null as any, 'fallback.xlsx')).toBe(false)
    })

    it('should read the error message from JSON and blob error bodies', async () => {
      expect(await service.getErrorMessage({ error: { params: { errMsg: 'json error' } } })).toBe('json error')
      const blobError = new Blob([JSON.stringify({ params: { errmsg: 'blob error' } })], { type: 'application/json' })
      expect(await service.getErrorMessage({ error: blobError })).toBe('blob error')
      expect(await service.getErrorMessage({ error: new Blob(['not json']) })).toBe('')
      expect(await service.getErrorMessage(null)).toBe('')
    })

    it('should read a blob error body with blob.text when it is available', async () => {
      const blobError: any = new Blob(['ignored'])
      blobError.text = jest.fn().mockResolvedValue(JSON.stringify({ params: { errMsg: 'text error' } }))
      expect(await service.getErrorMessage({ error: blobError })).toBe('text error')
      expect(blobError.text).toHaveBeenCalled()
    })

    it('should return an empty message when the blob cannot be read', async () => {
      const blobError: any = new Blob(['x'])
      const readSpy = jest.spyOn(FileReader.prototype, 'readAsText').mockImplementation(function (this: any) {
        this.onerror()
      })
      expect(await service.getErrorMessage({ error: blobError })).toBe('')
      readSpy.mockRestore()
    })
  })

  describe('stored data', () => {
    it('should store and return the config service', () => {
      service.setConfigService({ a: 1 })
      expect(service.getConfigService()).toEqual({ a: 1 })
    })

    it('should store and return the org data', () => {
      service.setOrgData({ rootOrgId: 'org1' })
      expect(service.getOrgData()).toEqual({ rootOrgId: 'org1' })
    })

    it('should store and return the parent org data', () => {
      service.setParentOrgData({ id: 'parent1' })
      expect(service.getParentOrgData()).toEqual({ id: 'parent1' })
    })

    it('should store and return the user roles', () => {
      service.setUserRoles(['MDO_ADMIN'])
      expect(service.getUserRoles()).toEqual(['MDO_ADMIN'])
    })
  })
})
