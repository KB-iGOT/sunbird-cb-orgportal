import { TestBed } from '@angular/core/testing';
import { HttpHeaders, HttpResponse } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import * as fileSaver from 'file-saver';

import { commonTestingProviders } from '@test/helpers/testing-providers';
import { OrgHierarchyService } from './org-hierarchy.service';

jest.mock('file-saver', () => ({ saveAs: jest.fn() }));

const BULK_LINK_URL = '/apis/proxies/v8/org/v2/hierarchy/bulk/link/';

describe('OrgHierarchyService', () => {
  let service: OrgHierarchyService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...commonTestingProviders()],
    });
    service = TestBed.inject(OrgHierarchyService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('bulk link (v2)', () => {
    it('should GET the sample file of the root org as a blob', () => {
      service.downloadSampleTemplate('org1').subscribe();
      const req = httpMock.expectOne(`${BULK_LINK_URL}org1/sample`);
      expect(req.request.method).toBe('GET');
      expect(req.request.responseType).toBe('blob');
      req.flush(new Blob(['x']));
    });

    it('should GET the export file of the root org as a blob', () => {
      service.exportFramework('org1').subscribe();
      const req = httpMock.expectOne(`${BULK_LINK_URL}org1/export`);
      expect(req.request.method).toBe('GET');
      expect(req.request.responseType).toBe('blob');
      req.flush(new Blob(['x']));
    });

    it('should POST the upload form data to the root org', () => {
      const formData = new FormData();
      service.uploadFreameworkTemplate(formData, 'org1').subscribe();
      const req = httpMock.expectOne(`${BULK_LINK_URL}org1`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toBe(formData);
      req.flush({ params: { status: 'SUCCESS' } });
    });

    it('should use the identifier (or id) as rootOrgId', () => {
      expect(service.getRootOrgId({ identifier: 'a', id: 'b' })).toBe('a');
      expect(service.getRootOrgId({ id: 'b' })).toBe('b');
      expect(service.getRootOrgId(null)).toBe('');
    });

    it('should treat a SUCCESS status or a returned fileName as a successful upload', () => {
      expect(service.isBulkUploadSuccess({ params: { status: 'SUCCESS' } })).toBe(true);
      expect(service.isBulkUploadSuccess({ params: { status: 'successful' } })).toBe(true);
      expect(service.isBulkUploadSuccess({ result: { fileName: 'f.xlsx' } })).toBe(true);
      expect(service.isBulkUploadSuccess({ params: { status: 'FAILED' } })).toBe(false);
      expect(service.isBulkUploadSuccess(null)).toBe(false);
    });

    it('should save the file with the Content-Disposition name, else the fallback name', () => {
      const saveAs = fileSaver.saveAs as unknown as jest.Mock;
      const body = new Blob(['x']);
      const headers = new HttpHeaders({ 'Content-Disposition': 'attachment; filename="hierarchy.xlsx"' });
      expect(service.saveDownloadedFile(new HttpResponse({ body, headers }), 'fallback.xlsx')).toBe(true);
      expect(saveAs).toHaveBeenLastCalledWith(body, 'hierarchy.xlsx');
      service.saveDownloadedFile(new HttpResponse({ body }), 'fallback.xlsx');
      expect(saveAs).toHaveBeenLastCalledWith(body, 'fallback.xlsx');
      expect(service.saveDownloadedFile(new HttpResponse<Blob>({ body: null }), 'fallback.xlsx')).toBe(false);
    });

    it('should read the error message from JSON and blob error bodies', async () => {
      expect(await service.getErrorMessage({ error: { params: { errMsg: 'json error' } } })).toBe('json error');
      const blobError = new Blob([JSON.stringify({ params: { errmsg: 'blob error' } })], { type: 'application/json' });
      expect(await service.getErrorMessage({ error: blobError })).toBe('blob error');
      expect(await service.getErrorMessage({ error: new Blob(['not json']) })).toBe('');
    });
  });
});
