import { UserCardComponent } from './user-card.component'
import { of, Subject } from 'rxjs'
import { DatePipe } from '@angular/common'
import { UntypedFormGroup } from '@angular/forms'

// Mock services and dependencies
// Everything the component reaches for on this service. getDesignations is gone - the
// designation list comes from searchDesignation now - and all of these are subscribed to,
// so each has to emit; individual tests override the ones they assert on.
const mockUsersService = {
	getUserById: jest.fn().mockReturnValue(of({})),
	getGroups: jest.fn().mockReturnValue(of([])),
	getMasterLanguages: jest.fn().mockReturnValue(of({ languages: [] })),
	getMasterNationlity: jest.fn().mockReturnValue(of({ nationalities: [] })),
	updateUserDetails: jest.fn().mockReturnValue(of({ result: {} })),
	addUserToRole: jest.fn().mockReturnValue(of({ result: {} })),
	searchDesignation: jest.fn().mockReturnValue(of({ result: { result: { data: [] } } })),
	TOTAL_USERS_LIMIT: 100,
	mentorList$: new Subject()
}

const mockRolesService = {
	getAllRoles: jest.fn()
}

const mockApprovalSvc = {
	getProfileConfig: jest.fn(),
	handleWorkflowV2: jest.fn(),
	handleWorkflow: jest.fn()
}

const mockDialog = {
	open: jest.fn().mockReturnValue({
		afterClosed: () => of(true)
	})
}

const mockSnackBar = {
	open: jest.fn()
}

const mockEvents = {
	raiseInteractTelemetry: jest.fn()
}

const mockRoute = {
	snapshot: {
		data: {
			configService: {
				unMappedUser: {
					rootOrgId: 'org123',
					roles: ['MDO_ADMIN']
				}
			}
		}
	}
}

const mockChangeDetectorRef = {
	detectChanges: jest.fn()
}

const mockDestroyRef = {
	onDestroy: jest.fn().mockReturnValue(() => {}),
}

describe('UserCardComponent', () => {
	let component: UserCardComponent
	const datePipe = new DatePipe('en-US')

	beforeEach(() => {
		// Reset mocks
		jest.clearAllMocks()

		// Setup mock responses
		mockUsersService.getUserById.mockReturnValue(of({
			userId: 'user123',
			firstName: 'John',
			lastName: 'Doe',
			profileDetails: {
				personalDetails: {
					firstname: 'John',
					primaryEmail: 'john@example.com',
					mobile: '9876543210',
					gender: 'MALE',
					dob: '01-01-1990'
				},
				professionalDetails: [{
					designation: 'Developer',
					group: 'IT'
				}],
				additionalProperties: {
					tag: ['tag1', 'tag2']
				},
				employmentDetails: {
					pinCode: '123456',
					employeeCode: 'EMP123'
				}
			},
			organisations: [{
				roles: ['CONTENT_CREATOR']
			}],
			roles: ['CONTENT_CREATOR']
		}))

		mockUsersService.searchDesignation.mockReturnValue(of({
			result: {
				result: {
					data: [
						{ designation: 'Developer', status: 'Active' },
						{ designation: 'Manager', status: 'Active' },
						{ designation: 'Analyst', status: 'Active' }
					]
				}
			}
		}))

		mockUsersService.getGroups.mockReturnValue(of({
			result: {
				response: ['IT', 'HR', 'Finance', 'Others']
			}
		}))

		mockUsersService.getMasterLanguages.mockReturnValue(of({
			languages: [
				{ name: 'English' },
				{ name: 'Hindi' }
			]
		}))

		mockRolesService.getAllRoles.mockReturnValue(of({
			result: {
				response: {
					value: JSON.stringify({
						orgTypeList: [{
							name: 'MDO',
							roles: ['MDO_ADMIN', 'CONTENT_CREATOR']
						}]
					})
				}
			}
		}))

		mockApprovalSvc.getProfileConfig.mockResolvedValue({
			profileData: ['field1', 'field2']
		})

		mockUsersService.updateUserDetails.mockReturnValue(of({ success: true }))
		mockUsersService.addUserToRole.mockReturnValue(of({ success: true }))
		mockApprovalSvc.handleWorkflowV2.mockReturnValue(of({ result: { data: true } }))

		// Initialize component
		component = new UserCardComponent(
			mockUsersService as any,
			mockRolesService as any,
			mockDialog as any,
			mockApprovalSvc as any,
			mockRoute as any,
			mockSnackBar as any,
			mockEvents as any,
			datePipe,
			mockChangeDetectorRef as any,
			mockDestroyRef as any,
		)

		// Initialize sample data
		component.usersData = [
			{
				userId: 'user123',
				firstName: 'John',
				lastName: 'Doe',
				profileDetails: {
					personalDetails: {
						firstname: 'John',
						profileStatusUpdatedOn: '2023-01-01 12:00:00'
					}
				}
			}
		]
	})

	it('should create the component', () => {
		expect(component).toBeTruthy()
	})

	it('should initialize with default values', () => {
		expect(component.startIndex).toBe(0)
		expect(component.pageSize).toBe(20)
		expect(component.selectedtags).toEqual([])
	})

	it('should leave profileStatusUpdatedOn unformatted', () => {
		// The code that trims the timestamp down to a date sits in the constructor, where
		// usersData - an @Input - is always still undefined, and ngOnChanges does not
		// repeat it. So the raw value reaches the template. Recorded in product-bugs.md.
		component.usersData = [{
			userId: 'user123',
			firstName: 'John',
			profileDetails: { profileStatusUpdatedOn: '2023-01-01 12:00:00' },
		}]

		component.ngOnChanges({} as any)

		expect(component.usersData[0].profileDetails.profileStatusUpdatedOn)
			.toBe('2023-01-01 12:00:00')
	})

	it('should load roles on init', async () => {
		// init() awaits each loader in turn, and ngOnInit does not await init().
		await component.init()
		expect(mockRolesService.getAllRoles).toHaveBeenCalled()
	})

	it('should load designations on init', async () => {
		// The designation list is loaded by ngOnInit directly, not through init().
		await component.loadDesignations()
		expect(mockUsersService.searchDesignation).toHaveBeenCalled()
	})

	it('should load groups on init', async () => {
		await component.init()
		expect(mockUsersService.getGroups).toHaveBeenCalled()
	})

	it('should load languages on init', async () => {
		await component.init()
		expect(mockUsersService.getMasterLanguages).toHaveBeenCalled()
	})

	it('should close other panels when a panel is opened', () => {
		const mockPanel1 = { close: jest.fn() }
		const mockPanel2 = { close: jest.fn() }
		const mockOpenPanel = mockPanel1

		component.panels = {
			forEach: (callback: Function) => {
				callback(mockPanel1)
				callback(mockPanel2)
			}
		} as any

		component.closeOtherPanels(mockOpenPanel as any)

		expect(mockPanel2.close).toHaveBeenCalled()
		expect(mockPanel1.close).not.toHaveBeenCalled()
	})

	it('should handle pagination change', () => {
		const mockPageEvent = { pageIndex: 2, pageSize: 25 }
		const emitSpy = jest.spyOn(component.paginationData, 'emit')

		component.onChangePage(mockPageEvent as any)

		// The emitted pageIndex is the offset the caller should fetch from
		// (pageIndex * pageSize), not the page number itself.
		expect(emitSpy).toHaveBeenCalledWith({ pageIndex: 50, pageSize: 25 })
	})

	it('should handle pagination change for approvals', () => {
		const mockPageEvent = { pageIndex: 2, pageSize: 25 }
		const emitSpy = jest.spyOn(component.paginationData, 'emit')

		component.isApprovals = true
		component.onChangePage(mockPageEvent as any)

		// Approvals page by the same offset as everything else.
		expect(emitSpy).toHaveBeenCalledWith({ pageIndex: 50, pageSize: 25 })
	})

	it('should emit search event', () => {
		const emitSpy = jest.spyOn(component.searchByEnterKey, 'emit')
		const mockEvent = { target: { value: 'search term' } }

		component.onSearch(mockEvent)

		expect(emitSpy).toHaveBeenCalledWith(mockEvent)
	})

	it('should handle onEditUser', () => {
		jest.useFakeTimers()
		try {
			// Pre-populate designationsMeta so onEditUser takes the sync else-branch
			// (avoiding the loadDesignations Promise that would defer the setTimeout).
			component.designationsMeta = [{ name: 'Developer' }]
			const mockUser = { userId: 'user123' }
			const mockPanel = { open: jest.fn() }

			component.onEditUser(mockUser, mockPanel)

			expect(mockUsersService.getUserById).toHaveBeenCalledWith('user123')
			jest.runAllTimers()
			expect(mockPanel.open).toHaveBeenCalled()
		} finally {
			jest.useRealTimers()
		}
	})

	it('should get user avatar name', () => {
		const user = {
			firstName: 'John',
			profileDetails: {
				personalDetails: {
					firstname: 'John'
				}
			}
		}

		const result = component.getUseravatarName(user)
		expect(result).toBe('John')
	})

	it('should mark user status', () => {
		const user = { userId: 'user123' }
		component.markStatus('ACTIVE', user)

		expect(mockUsersService.updateUserDetails).toHaveBeenCalledWith({
			request: {
				userId: 'user123',
				profileDetails: {
					profileStatus: 'ACTIVE',
				},
			},
		})
	})

	it('should submit form data and update user', () => {
		// Setup
		const mockUser = { userId: 'user123' }
		const mockPanel = { close: jest.fn() }
		component.updateUserDataForm = {
			valid: true,
			value: { roles: [] },
			reset: jest.fn(),
			controls: {
				dob: { value: new Date('1990-01-01') },
				domicileMedium: { value: 'English' },
				gender: { value: 'Male' },
				category: { value: 'General' },
				mobile: { value: '9876543210' },
				primaryEmail: { value: 'john@example.com' },
				designation: { value: 'Developer' },
				group: { value: 'IT' },
				pincode: { value: '123456' },
				employeeID: { value: 'EMP123' }
			}
		} as unknown as UntypedFormGroup

		component.selectedtags = ['tag1', 'tag2']
		const updateSpy = jest.spyOn(component.updateList, 'emit')

		// Execute
		component.onSubmit(component.updateUserDataForm, mockUser, mockPanel)

		// Verify — all mocks return of(...) so subscriptions resolve synchronously
		expect(mockUsersService.updateUserDetails).toHaveBeenCalled()
		expect(mockPanel.close).toHaveBeenCalled()
		expect(updateSpy).toHaveBeenCalled()
		expect(mockSnackBar.open).toHaveBeenCalledWith(
			'User updated Successfully, updated data will be reflecting in sometime.',
			'X',
			expect.any(Object)
		)
	})

	describe('onSubmit — addUserToRole error handling', () => {
		const makeForm = (overrides: any = {}) => ({
			valid: true,
			value: { roles: ['CONTENT_CREATOR'] },
			reset: jest.fn(),
			controls: {
				dob: { value: new Date('1990-01-01') },
				domicileMedium: { value: '' },
				gender: { value: '' },
				category: { value: '' },
				mobile: { value: '9876543210' },
				primaryEmail: { value: 'john@example.com' },
				designation: { value: 'Developer' },
				group: { value: 'IT' },
				pincode: { value: '' },
				employeeID: { value: '' },
				bpCoTrainerRole: { value: '' },
				...overrides,
			},
		})

		beforeEach(() => {
			mockUsersService.updateUserDetails.mockReturnValue(of({ success: true }))
			// MDO_LEADER can edit roles
			component['isMdoLeader'] = true
			component['isMdoAdmin'] = false
			component.orguserRoles = ['PUBLIC']
			component.userRoles = new Set(['CONTENT_CREATOR'])
		})

		it('should show backend errmsg from addUserToRole error response', () => {
			const { throwError } = require('rxjs')
			mockUsersService.addUserToRole.mockReturnValue(
				throwError(() => ({ error: { params: { errmsg: 'User role update failed' } } }))
			)
			const mockUser = { userId: 'user123', organisations: [{ roles: ['PUBLIC'] }] }
			const mockPanel = { close: jest.fn() }

			component.onSubmit(makeForm() as any, mockUser, mockPanel)

			expect(mockSnackBar.open).toHaveBeenCalledWith('User role update failed', 'X', expect.any(Object))
		})

		it('should show fallback message when addUserToRole error has no errmsg', () => {
			const { throwError } = require('rxjs')
			mockUsersService.addUserToRole.mockReturnValue(
				throwError(() => ({ error: { params: { errmsg: null } } }))
			)
			const mockUser = { userId: 'user123', organisations: [{ roles: ['PUBLIC'] }] }
			const mockPanel = { close: jest.fn() }

			component.onSubmit(makeForm() as any, mockUser, mockPanel)

			expect(mockSnackBar.open).toHaveBeenCalledWith('Error in updating user roles', 'X', expect.any(Object))
		})
	})

	it('should handle approvals submission', () => {
		// Setup
		const mockPanel = { close: jest.fn() }
		const mockAppData = {
			userWorkflow: {
				wfInfo: [
					{
						actorUUID: 'actor123',
						applicationId: 'app123',
						serviceName: 'service1',
						userId: 'user123',
						wfId: 'wf123',
						deptName: 'dept1',
						updateFieldValues: JSON.stringify([
							{
								toValue: { name: 'newValue' }
							}
						])
					}
				]
			}
		}
		component.currentFilter = 'transfers'
		component.actionList = []
		// onTransferSubmit checks approvalData.length once each request has been sent.
		component.approvalData = []

		// Execute
		component.onApprovalSubmit(mockPanel, mockAppData)

		// Verify
		expect(mockApprovalSvc.handleWorkflowV2).toHaveBeenCalledTimes(1)
		expect(mockApprovalSvc.handleWorkflowV2).toHaveBeenCalledWith({
			request: [expect.objectContaining({ action: 'APPROVE', wfId: 'wf123', applicationId: 'app123' })],
		})
		expect(mockPanel.close).toHaveBeenCalled()
	})

	it('should save mentor profile', () => {
		// Setup
		const mockUser = {
			userId: 'user123',
			rootOrgId: 'org123',
			roles: [{ role: 'CONTENT_CREATOR' }]
		}
		const mockEvent = { checked: true }
		component.userRoles = new Set(['CONTENT_CREATOR'])

		// Execute
		component.saveMentorProfile(mockUser, mockEvent)

		// Verify
		expect(mockUsersService.addUserToRole).toHaveBeenCalledWith({
			request: {
				organisationId: 'org123',
				userId: 'user123',
				roles: ['CONTENT_CREATOR', 'MENTOR']
			}
		})
		// addUserToRole returns of(...) so the subscribe callback resolves synchronously
		expect(mockSnackBar.open).toHaveBeenCalledWith('User Assigned as Mentor Successfully')
	})

	it('should detect if user has mentor role', () => {
		// Setup
		const userWithMentor = {
			roles: [{ role: 'CONTENT_CREATOR' }, { role: 'MENTOR' }]
		}

		const userWithoutMentor = {
			roles: [{ role: 'CONTENT_CREATOR' }]
		}

		// Execute & Verify
		expect(component.getUserRoles(userWithMentor)).toBe(true)
		expect(component.getUserRoles(userWithoutMentor)).toBe(false)
	})

	it('should transform date string to Date object', () => {
		// Access private method using any type
		const component: any = new UserCardComponent(
			mockUsersService as any,
			mockRolesService as any,
			mockDialog as any,
			mockApprovalSvc as any,
			mockRoute as any,
			mockSnackBar as any,
			mockEvents as any,
			datePipe,
			mockChangeDetectorRef as any,
			mockDestroyRef as any,
		)

		// Test ISO format date
		expect(component.getDateFromText('2023-01-01T12:00:00')).toBe('2023-01-01')

		// Test DD-MM-YYYY format
		expect(component.getDateFromText('01-01-2023')).toBeInstanceOf(Date)

		// Test empty string
		expect(component.getDateFromText('')).toBe('')
	})

	describe('parseFieldValues', () => {
		let comp: any

		beforeEach(() => {
			comp = new UserCardComponent(
				mockUsersService as any,
				mockRolesService as any,
				mockDialog as any,
				mockApprovalSvc as any,
				mockRoute as any,
				mockSnackBar as any,
				mockEvents as any,
				datePipe,
				mockChangeDetectorRef as any,
				mockDestroyRef as any,
			)
		})

		it('should return the array as-is when updateFieldValues is already an array', () => {
			const input = [{ toValue: { group: 'Group A' } }]
			expect(comp.parseFieldValues(input)).toBe(input)
		})

		it('should parse and return array when updateFieldValues is a JSON string', () => {
			const input = JSON.stringify([{ toValue: { designation: 'Manager' } }])
			const result = comp.parseFieldValues(input)
			expect(result).toEqual([{ toValue: { designation: 'Manager' } }])
		})

		it('should return empty array for invalid JSON string', () => {
			expect(comp.parseFieldValues('not-json')).toEqual([])
		})

		it('should return empty array for null or undefined', () => {
			expect(comp.parseFieldValues(null)).toEqual([])
			expect(comp.parseFieldValues(undefined)).toEqual([])
		})
	})

	describe('getFieldsMappedData', () => {
		it('should populate needApprovalList for group and designation fields', async () => {
			const wf = {
				wfId: 'wf1',
				updateFieldValues: JSON.stringify([
					{ fieldKey: 'professionalDetails', toValue: { group: 'Group B' }, fromValue: {} },
					{ fieldKey: 'professionalDetails', toValue: { designation: 'Manager' }, fromValue: {} },
				]),
			}
			const approvalData: any[] = [{ userWorkflow: { wfInfo: [wf] } }]

			await component.getFieldsMappedData(approvalData)

			expect(approvalData[0].needApprovalList.length).toBe(2)
			expect(approvalData[0].needApprovalList[0].feildName).toBe('group')
			expect(approvalData[0].needApprovalList[0].value).toBe('Group B')
			expect(approvalData[0].needApprovalList[1].feildName).toBe('designation')
			expect(approvalData[0].needApprovalList[1].value).toBe('Manager')
		})

		it('should populate orgChangeList for name (org transfer) field', async () => {
			const wf = {
				wfId: 'wf2',
				updateFieldValues: JSON.stringify([
					{ fieldKey: 'professionalDetails', toValue: { name: 'New Org' }, fromValue: { name: 'Old Org' } },
				]),
			}
			const approvalData: any[] = [{ userWorkflow: { wfInfo: [wf] } }]

			await component.getFieldsMappedData(approvalData)

			expect(approvalData[0].orgChangeList.length).toBe(1)
			expect(approvalData[0].orgChangeList[0].toValue).toBe('New Org')
			expect(approvalData[0].orgChangeList[0].fromValue).toBe('Old Org')
			expect(approvalData[0].needApprovalList.length).toBe(0)
		})

		it('should skip fields with no toValue', async () => {
			const wf = {
				wfId: 'wf3',
				updateFieldValues: JSON.stringify([
					{ fieldKey: 'professionalDetails', toValue: null, fromValue: {} },
				]),
			}
			const approvalData: any[] = [{ userWorkflow: { wfInfo: [wf] } }]

			await component.getFieldsMappedData(approvalData)

			expect(approvalData[0].needApprovalList.length).toBe(0)
		})

		it('should handle updateFieldValues already parsed as an array', async () => {
			const wf = {
				wfId: 'wf4',
				updateFieldValues: [{ fieldKey: 'professionalDetails', toValue: { group: 'Group C' }, fromValue: {} }],
			}
			const approvalData: any[] = [{ userWorkflow: { wfInfo: [wf] } }]

			await component.getFieldsMappedData(approvalData)

			expect(approvalData[0].needApprovalList.length).toBe(1)
			expect(approvalData[0].needApprovalList[0].value).toBe('Group C')
		})
	})

	describe('getApprovalData', () => {
		it('should always call getFieldsMappedData without depending on profileData', () => {
			const spy = jest.spyOn(component, 'getFieldsMappedData')
			component.isApprovals = true
			component.usersData = [{
				userWorkflow: {
					userInfo: { wid: 'user123' },
					wfInfo: [{ updateFieldValues: '[]' }],
				},
			}]
			component.getApprovalData()
			expect(spy).toHaveBeenCalled()
		})
	})

	describe('getUserMappedData — transfers branch', () => {
		it('should put current group and designation in noneedApprovalList when needApprovalList is empty (org-only transfer)', done => {
			component.currentFilter = 'transfers'
			const data: any = {
				userWorkflow: { userInfo: { wid: 'user123' } },
				needApprovalList: [],
				noneedApprovalList: [],
			}

			component.getUserMappedData([data])

			setTimeout(() => {
				expect(data.noneedApprovalList.some((f: any) => f.feildName === 'group')).toBe(true)
				expect(data.noneedApprovalList.some((f: any) => f.feildName === 'designation')).toBe(true)
				done()
			}, 0)
		})

		it('should not put group in noneedApprovalList when group is already in needApprovalList', done => {
			component.currentFilter = 'transfers'
			const data: any = {
				userWorkflow: { userInfo: { wid: 'user123' } },
				needApprovalList: [{ feildName: 'group', value: 'Group B' }],
				noneedApprovalList: [],
			}

			component.getUserMappedData([data])

			setTimeout(() => {
				expect(data.noneedApprovalList.some((f: any) => f.feildName === 'group')).toBe(false)
				expect(data.noneedApprovalList.some((f: any) => f.feildName === 'designation')).toBe(true)
				done()
			}, 0)
		})

		// Mock profile (beforeEach): group 'IT', designation 'Developer'
		const transferData = (needApprovalList: any[]) => ({
			userWorkflow: { userInfo: { wid: 'user123' } },
			needApprovalList,
			noneedApprovalList: [],
		})
		const fields = (list: any[]) => list.map((f: any) => f.feildName).sort()

		it('should show group and designation read-only when both are sent unchanged', () => {
			component.currentFilter = 'transfers'
			const data: any = transferData([
				{ label: 'Group', feildName: 'group', value: 'IT' },
				{ label: 'Designation', feildName: 'designation', value: 'Developer' },
			])

			component.getUserMappedData([data])

			expect(data.needApprovalList).toEqual([])
			expect(data.noneedApprovalList).toEqual([
				{ label: 'Group', feildName: 'group', value: 'IT' },
				{ label: 'Designation', feildName: 'designation', value: 'Developer' },
			])
		})

		it('should keep only the changed group for approval and show designation read-only', () => {
			component.currentFilter = 'transfers'
			const data: any = transferData([
				{ label: 'Group', feildName: 'group', value: 'Group B' },
				{ label: 'Designation', feildName: 'designation', value: 'Developer' },
			])

			component.getUserMappedData([data])

			expect(fields(data.needApprovalList)).toEqual(['group'])
			expect(data.noneedApprovalList).toEqual([{ label: 'Designation', feildName: 'designation', value: 'Developer' }])
		})

		it('should keep only the changed designation for approval and show group read-only', () => {
			component.currentFilter = 'transfers'
			const data: any = transferData([
				{ label: 'Group', feildName: 'group', value: 'IT' },
				{ label: 'Designation', feildName: 'designation', value: 'Manager' },
			])

			component.getUserMappedData([data])

			expect(fields(data.needApprovalList)).toEqual(['designation'])
			expect(data.noneedApprovalList).toEqual([{ label: 'Group', feildName: 'group', value: 'IT' }])
		})

		it('should keep both for approval when group and designation are both changed', () => {
			component.currentFilter = 'transfers'
			const data: any = transferData([
				{ label: 'Group', feildName: 'group', value: 'Group B' },
				{ label: 'Designation', feildName: 'designation', value: 'Manager' },
			])

			component.getUserMappedData([data])

			expect(fields(data.needApprovalList)).toEqual(['designation', 'group'])
			expect(data.noneedApprovalList).toEqual([])
		})

		it('should treat values differing only by case or spaces as unchanged', () => {
			component.currentFilter = 'transfers'
			const data: any = transferData([
				{ label: 'Group', feildName: 'group', value: ' it ' },
				{ label: 'Designation', feildName: 'designation', value: 'DEVELOPER' },
			])

			component.getUserMappedData([data])

			expect(data.needApprovalList).toEqual([])
			expect(fields(data.noneedApprovalList)).toEqual(['designation', 'group'])
		})

		it('should keep a field for approval when the profile has no current value for it', () => {
			component.currentFilter = 'transfers'
			mockUsersService.getUserById.mockReturnValue(of({ profileDetails: { professionalDetails: [{}] } }))
			const data: any = transferData([{ label: 'Group', feildName: 'group', value: 'Group A' }])

			component.getUserMappedData([data])

			expect(fields(data.needApprovalList)).toEqual(['group'])
			expect(data.noneedApprovalList).toEqual([])
		})

		it('should not filter needApprovalList on the profile verification tab', () => {
			component.currentFilter = 'profileverification'
			const data: any = transferData([
				{ label: 'Group', feildName: 'group', value: 'IT' },
				{ label: 'Designation', feildName: 'designation', value: 'Developer' },
			])

			component.getUserMappedData([data])

			expect(fields(data.needApprovalList)).toEqual(['designation', 'group'])
		})

		it('should enable the Approve button once only the changed field is actioned', () => {
			component.currentFilter = 'transfers'
			const data: any = transferData([
				{ label: 'Group', feildName: 'group', value: 'Group B', wfId: 'wf-group' },
				{ label: 'Designation', feildName: 'designation', value: 'Developer', wfId: 'wf-desig' },
			])

			component.getUserMappedData([data])
			component.actionList = [{ wfId: 'wf-group', action: 'APPROVE' }]

			// mirrors [disabled]="appData?.needApprovalList?.length !== actionList?.length"
			expect(data.needApprovalList.length !== component.actionList.length).toBe(false)
		})
	})

	describe('onTransferSubmit', () => {
		it('should auto-approve all wfInfo entries including GROUP_CHANGE and DESIGNATION_CHANGE', () => {
			const mockPanel = { close: jest.fn() }
			const mockAppData = {
				userWorkflow: {
					wfInfo: [
						{
							actorUUID: 'actor1',
							applicationId: 'app1',
							serviceName: 'profile',
							userId: 'user1',
							wfId: 'wf-org',
							deptName: 'Dept A',
							updateFieldValues: JSON.stringify([
								{ toValue: { name: 'New Org' }, fromValue: { name: 'Old Org' }, fieldKey: 'professionalDetails' },
							]),
						},
						{
							actorUUID: 'actor1',
							applicationId: 'app1',
							serviceName: 'profile',
							userId: 'user1',
							wfId: 'wf-group',
							deptName: 'Dept A',
							updateFieldValues: JSON.stringify([
								{ toValue: { group: 'Group B' }, fromValue: {}, fieldKey: 'professionalDetails' },
							]),
						},
						{
							actorUUID: 'actor1',
							applicationId: 'app1',
							serviceName: 'profile',
							userId: 'user1',
							wfId: 'wf-desig',
							deptName: 'Dept A',
							updateFieldValues: JSON.stringify([
								{ toValue: { designation: 'Manager' }, fromValue: {}, fieldKey: 'professionalDetails' },
							]),
						},
					],
				},
			}

			component.currentFilter = 'transfers'
			component.actionList = []
			component.approvalData = []

			component.onTransferSubmit(mockPanel, mockAppData)

			// All 3 wfInfo entries go in ONE batched call, same as the profile flow
			expect(mockApprovalSvc.handleWorkflowV2).toHaveBeenCalledTimes(1)
			const sent = mockApprovalSvc.handleWorkflowV2.mock.calls[0][0].request
			expect(sent.map((r: any) => r.wfId)).toEqual(['wf-org', 'wf-group', 'wf-desig'])
			expect(sent[0]).toEqual({
				action: 'APPROVE',
				comment: '',
				state: 'SEND_FOR_APPROVAL',
				userId: 'user1',
				applicationId: 'app1',
				actorUserId: 'actor1',
				wfId: 'wf-org',
				deptName: 'Dept A',
				serviceName: 'profile',
				updateFieldValues: [{ toValue: { name: 'New Org' }, fromValue: { name: 'Old Org' }, fieldKey: 'professionalDetails' }],
			})
			expect(mockPanel.close).toHaveBeenCalled()
		})

		it('should keep an explicit REJECT on group/designation instead of overriding it with APPROVE', () => {
			const mockPanel = { close: jest.fn() }
			const mockAppData = {
				userWorkflow: {
					wfInfo: [
						{ actorUUID: 'a1', applicationId: 'app1', serviceName: 'profile', userId: 'u1', wfId: 'wf-org',
							updateFieldValues: JSON.stringify([{ toValue: { name: 'New Org' } }]) },
						{ actorUUID: 'a1', applicationId: 'app1', serviceName: 'profile', userId: 'u1', wfId: 'wf-group',
							updateFieldValues: JSON.stringify([{ toValue: { group: 'Group B' } }]) },
					],
				},
			}
			component.currentFilter = 'transfers'
			component.actionList = [{ wfId: 'wf-group', action: 'REJECT', comment: 'wrong group' }]
			component.approvalData = []

			component.onTransferSubmit(mockPanel, mockAppData)

			const sent = mockApprovalSvc.handleWorkflowV2.mock.calls[0][0].request
			expect(sent).toHaveLength(2)
			expect(sent.find((r: any) => r.wfId === 'wf-group')).toEqual(expect.objectContaining({ action: 'REJECT', comment: 'wrong group' }))
			expect(sent.find((r: any) => r.wfId === 'wf-org')).toEqual(expect.objectContaining({ action: 'APPROVE' }))
		})

		it('should reject an org transfer via one batched V2 call', () => {
			const mockPanel = { close: jest.fn() }
			const mockAppData = {
				userWorkflow: {
					wfInfo: [
						{ actorUUID: 'a1', applicationId: 'app1', serviceName: 'profile', userId: 'u1', wfId: 'wf-org',
							updateFieldValues: JSON.stringify([{ toValue: { name: 'New Org' } }]) },
					],
				},
			}
			mockDialog.open.mockReturnValue({ afterClosed: () => of(true) })

			component.confirmTransferRequest({}, mockAppData, { source: {} }, mockPanel)

			expect(mockApprovalSvc.handleWorkflow).not.toHaveBeenCalled()
			expect(mockApprovalSvc.handleWorkflowV2).toHaveBeenCalledWith({
				request: [expect.objectContaining({ action: 'REJECT', state: 'SEND_FOR_APPROVAL', wfId: 'wf-org', serviceName: 'profile' })],
			})
			expect(mockPanel.close).toHaveBeenCalled()
		})

		it('should not duplicate wfId already in actionList', () => {
			const mockPanel = { close: jest.fn() }
			const wfEntry = {
				actorUUID: 'actor1',
				applicationId: 'app1',
				serviceName: 'profile',
				userId: 'user1',
				wfId: 'wf-org',
				deptName: 'Dept A',
				updateFieldValues: JSON.stringify([
					{ toValue: { name: 'New Org' }, fromValue: { name: 'Old Org' }, fieldKey: 'professionalDetails' },
				]),
			}
			const mockAppData = { userWorkflow: { wfInfo: [wfEntry] } }

			component.currentFilter = 'transfers'
			component.actionList = [{ wfId: 'wf-org', action: 'APPROVE' }]
			component.approvalData = []

			component.onTransferSubmit(mockPanel, mockAppData)

			expect(mockApprovalSvc.handleWorkflowV2).toHaveBeenCalledTimes(1)
		})
	})

	describe('onTransferSubmit — batched V2 call handling', () => {
		const orgWf = (overrides: any = {}) => ({
			actorUUID: 'a1', applicationId: 'app1', serviceName: 'profile', userId: 'u1', wfId: 'wf-org', deptName: 'Dept A',
			updateFieldValues: JSON.stringify([{ toValue: { name: 'New Org' }, fromValue: { name: 'Old Org' } }]),
			...overrides,
		})

		beforeEach(() => {
			component.currentFilter = 'transfers'
			component.actionList = []
			component.approvalData = []
		})

		it('should close panel, show snackbar, refresh list and clear actionList on success', () => {
			const mockPanel = { close: jest.fn() }
			const updateSpy = jest.spyOn(component.updateList, 'emit')

			component.onTransferSubmit(mockPanel, { userWorkflow: { wfInfo: [orgWf()] } })

			expect(mockPanel.close).toHaveBeenCalled()
			expect(mockSnackBar.open).toHaveBeenCalledWith('Request has been updated', 'X', { duration: 5000 })
			expect(updateSpy).toHaveBeenCalled()
			expect(component.actionList).toEqual([])
		})

		it('should not close panel or show success when the API returns no data', () => {
			mockApprovalSvc.handleWorkflowV2.mockReturnValue(of({ result: { data: null } }))
			const mockPanel = { close: jest.fn() }
			const updateSpy = jest.spyOn(component.updateList, 'emit')

			component.onTransferSubmit(mockPanel, { userWorkflow: { wfInfo: [orgWf()] } })

			expect(mockApprovalSvc.handleWorkflowV2).toHaveBeenCalledTimes(1)
			expect(mockPanel.close).not.toHaveBeenCalled()
			expect(mockSnackBar.open).not.toHaveBeenCalled()
			expect(updateSpy).not.toHaveBeenCalled()
			expect(component.actionList).toHaveLength(1)
		})

		it('should emit disableButton when there are no approvals left', () => {
			const disableSpy = jest.spyOn(component.disableButton, 'emit')

			component.onTransferSubmit({ close: jest.fn() }, { userWorkflow: { wfInfo: [orgWf()] } })

			expect(disableSpy).toHaveBeenCalled()
		})

		it('should not emit disableButton when approvals remain', () => {
			component.approvalData = [{ id: 'other' }]
			const disableSpy = jest.spyOn(component.disableButton, 'emit')

			component.onTransferSubmit({ close: jest.fn() }, { userWorkflow: { wfInfo: [orgWf()] } })

			expect(disableSpy).not.toHaveBeenCalled()
		})

		it('should not call the API when there is nothing to send', () => {
			const mockPanel = { close: jest.fn() }

			component.onTransferSubmit(mockPanel, { userWorkflow: { wfInfo: [] } })
			component.onTransferSubmit(mockPanel, { userWorkflow: {} })

			expect(mockApprovalSvc.handleWorkflowV2).not.toHaveBeenCalled()
			expect(mockPanel.close).not.toHaveBeenCalled()
		})

		it('should skip wfInfo entries with no field values', () => {
			const emptyWf = orgWf({ wfId: 'wf-empty', updateFieldValues: '[]' })

			component.onTransferSubmit({ close: jest.fn() }, { userWorkflow: { wfInfo: [orgWf(), emptyWf] } })

			const sent = mockApprovalSvc.handleWorkflowV2.mock.calls[0][0].request
			expect(sent.map((r: any) => r.wfId)).toEqual(['wf-org'])
		})

		it('should accept updateFieldValues that is already an array', () => {
			const fields = [{ toValue: { name: 'New Org' } }]

			component.onTransferSubmit({ close: jest.fn() }, { userWorkflow: { wfInfo: [orgWf({ updateFieldValues: fields })] } })

			const sent = mockApprovalSvc.handleWorkflowV2.mock.calls[0][0].request
			expect(sent[0].updateFieldValues).toEqual(fields)
		})

		it('should default deptName to an empty string when missing', () => {
			component.onTransferSubmit({ close: jest.fn() }, { userWorkflow: { wfInfo: [orgWf({ deptName: undefined })] } })

			const sent = mockApprovalSvc.handleWorkflowV2.mock.calls[0][0].request
			expect(sent[0].deptName).toBe('')
		})

		it('should blank comments on APPROVE entries but keep the reason on REJECT entries', () => {
			component.actionList = [
				{ wfId: 'wf-group', action: 'APPROVE', comment: 'stale text' },
				{ wfId: 'wf-desig', action: 'REJECT', comment: 'wrong designation' },
			]

			component.onTransferSubmit({ close: jest.fn() }, { userWorkflow: { wfInfo: [orgWf()] } })

			const sent = mockApprovalSvc.handleWorkflowV2.mock.calls[0][0].request
			expect(sent.find((r: any) => r.wfId === 'wf-group').comment).toBe('')
			expect(sent.find((r: any) => r.wfId === 'wf-desig').comment).toBe('wrong designation')
		})

		it('should send the request in the same { request: [...] } shape as the profile flow', () => {
			component.onTransferSubmit({ close: jest.fn() }, { userWorkflow: { wfInfo: [orgWf()] } })

			const payload = mockApprovalSvc.handleWorkflowV2.mock.calls[0][0]
			expect(Object.keys(payload)).toEqual(['request'])
			expect(Array.isArray(payload.request)).toBe(true)
			expect(mockApprovalSvc.handleWorkflow).not.toHaveBeenCalled()
		})
	})

	describe('confirmTransferRequest — reject via V2', () => {
		const orgWf = (overrides: any = {}) => ({
			actorUUID: 'a1', applicationId: 'app1', serviceName: 'profile', userId: 'u1', wfId: 'wf-org', deptName: 'Dept A',
			updateFieldValues: JSON.stringify([{ toValue: { name: 'New Org' }, fromValue: { name: 'Old Org' } }]),
			...overrides,
		})
		const groupWf = {
			actorUUID: 'a1', applicationId: 'app1', serviceName: 'profile', userId: 'u1', wfId: 'wf-group',
			updateFieldValues: JSON.stringify([{ toValue: { group: 'Group B' } }]),
		}

		afterEach(() => {
			mockDialog.open.mockReturnValue({ afterClosed: () => of(true) })
		})

		it('should reject every pending wf (org, group, designation) in one call with the full request shape', () => {
			mockDialog.open.mockReturnValue({ afterClosed: () => of(true) })

			component.confirmTransferRequest({}, { userWorkflow: { wfInfo: [orgWf(), groupWf] } }, { source: {} }, { close: jest.fn() })

			expect(mockApprovalSvc.handleWorkflowV2).toHaveBeenCalledTimes(1)
			expect(mockApprovalSvc.handleWorkflowV2).toHaveBeenCalledWith({
				request: [
					{
						action: 'REJECT',
						comment: '',
						state: 'SEND_FOR_APPROVAL',
						userId: 'u1',
						applicationId: 'app1',
						actorUserId: 'a1',
						wfId: 'wf-org',
						deptName: 'Dept A',
						serviceName: 'profile',
						updateFieldValues: [{ toValue: { name: 'New Org' }, fromValue: { name: 'Old Org' } }],
					},
					expect.objectContaining({ action: 'REJECT', wfId: 'wf-group', deptName: '', updateFieldValues: [{ toValue: { group: 'Group B' } }] }),
				],
			})
		})

		it('should show snackbar, close panel, refresh list and clear actionList on success', () => {
			mockDialog.open.mockReturnValue({ afterClosed: () => of(true) })
			const mockPanel = { close: jest.fn() }
			const updateSpy = jest.spyOn(component.updateList, 'emit')
			component.actionList = [{ wfId: 'wf-group', action: 'APPROVE' }]

			component.confirmTransferRequest({}, { userWorkflow: { wfInfo: [orgWf()] } }, { source: {} }, mockPanel)

			expect(mockSnackBar.open).toHaveBeenCalledWith('Request rejected successfully', 'X', { duration: 5000 })
			expect(mockPanel.close).toHaveBeenCalled()
			expect(updateSpy).toHaveBeenCalled()
			expect(component.actionList).toEqual([])
		})

		it('should not call the API when there are no pending wfs', () => {
			mockDialog.open.mockReturnValue({ afterClosed: () => of(true) })
			const mockPanel = { close: jest.fn() }

			component.confirmTransferRequest({}, { userWorkflow: { wfInfo: [] } }, { source: {} }, mockPanel)
			component.confirmTransferRequest({}, { userWorkflow: {} }, { source: {} }, mockPanel)

			expect(mockApprovalSvc.handleWorkflowV2).not.toHaveBeenCalled()
			expect(mockApprovalSvc.handleWorkflow).not.toHaveBeenCalled()
			expect(mockPanel.close).not.toHaveBeenCalled()
		})

		it('should accept updateFieldValues that is already an array', () => {
			mockDialog.open.mockReturnValue({ afterClosed: () => of(true) })
			const fields = [{ toValue: { name: 'New Org' } }]

			component.confirmTransferRequest({}, { userWorkflow: { wfInfo: [orgWf({ updateFieldValues: fields })] } }, { source: {} }, { close: jest.fn() })

			expect(mockApprovalSvc.handleWorkflowV2.mock.calls[0][0].request[0].updateFieldValues).toEqual(fields)
		})

		it('should send the reason typed on the Group/Designation radio for that field and empty for the rest', () => {
			mockDialog.open.mockReturnValue({ afterClosed: () => of(true) })
			component.actionList = [{ wfId: 'wf-group', action: 'REJECT', comment: 'wrong group' }]

			component.confirmTransferRequest({}, { userWorkflow: { wfInfo: [orgWf(), groupWf] } }, { source: {} }, { close: jest.fn() })

			const sent = mockApprovalSvc.handleWorkflowV2.mock.calls[0][0].request
			expect(sent.find((r: any) => r.wfId === 'wf-group').comment).toBe('wrong group')
			expect(sent.find((r: any) => r.wfId === 'wf-org').comment).toBe('')
		})

		it('should fall back to wf.comment when no reason was typed for that field', () => {
			mockDialog.open.mockReturnValue({ afterClosed: () => of(true) })
			component.actionList = []

			component.confirmTransferRequest({}, { userWorkflow: { wfInfo: [orgWf({ comment: 'from api' })] } }, { source: {} }, { close: jest.fn() })

			expect(mockApprovalSvc.handleWorkflowV2.mock.calls[0][0].request[0].comment).toBe('from api')
		})

		it('should not call the API when the confirm dialog is cancelled', () => {
			mockDialog.open.mockReturnValue({ afterClosed: () => of(false) })
			const event = { source: { checked: false } }
			const data: any = { userWorkflow: { wfInfo: [orgWf()] } }

			component.confirmTransferRequest({}, data, event, { close: jest.fn() })

			expect(mockApprovalSvc.handleWorkflowV2).not.toHaveBeenCalled()
			expect(event.source.checked).toBe(true)
			expect(data.enableToggle).toBe(true)
		})
	})

	describe('getApprovalUserData — panel reopen resets field actions', () => {
		it('should reset field.action on all needApprovalList items when panel is reopened', () => {
			const mockPanel = { expanded: true, close: jest.fn() }
			const needApprovalList = [
				{ label: 'Group', feildName: 'group', action: 'APPROVE' },
				{ label: 'Designation', feildName: 'designation', action: 'APPROVE' },
			]
			const mockUser = { userId: 'user1', enableEdit: false, needApprovalList: [] }
			const mockAppData = {
				userWorkflow: { userInfo: { wid: 'user1' } },
				needApprovalList,
			}

			component.getApprovalUserData(mockUser, mockAppData.userWorkflow, mockPanel as any, mockAppData)

			expect(needApprovalList[0].action).toBeUndefined()
			expect(needApprovalList[1].action).toBeUndefined()
		})

		it('should also reset actionList and form when panel is reopened', () => {
			const mockPanel = { expanded: true, close: jest.fn() }
			const mockUser = { userId: 'user1', enableEdit: false, needApprovalList: [] }
			const mockAppData = {
				userWorkflow: { userInfo: { wid: 'user1' } },
				needApprovalList: [],
			}
			component.actionList = [{ wfId: 'wf1', action: 'APPROVE' }]

			component.getApprovalUserData(mockUser, mockAppData.userWorkflow, mockPanel as any, mockAppData)

			expect(component.actionList).toEqual([])
		})
	})

	describe('approve button disabled condition — transfers', () => {
		it('should be enabled when only org changed (empty needApprovalList)', () => {
			component.actionList = []
			const appData = { needApprovalList: [] as any[] }
			expect(appData.needApprovalList.length !== component.actionList.length).toBe(false)
		})

		it('should be disabled when group is in needApprovalList but not yet actioned', () => {
			component.actionList = []
			const appData = { needApprovalList: [{ label: 'Group', feildName: 'group', value: 'IT' }] }
			expect(appData.needApprovalList.length !== component.actionList.length).toBe(true)
		})

		it('should be enabled when group is in needApprovalList and actioned', () => {
			component.actionList = [{ wfId: 'wf-group', action: 'APPROVE' }]
			const appData = { needApprovalList: [{ label: 'Group', feildName: 'group', value: 'IT' }] }
			expect(appData.needApprovalList.length !== component.actionList.length).toBe(false)
		})

		it('should be disabled when designation is in needApprovalList but not yet actioned', () => {
			component.actionList = []
			const appData = { needApprovalList: [{ label: 'Designation', feildName: 'designation', value: 'Manager' }] }
			expect(appData.needApprovalList.length !== component.actionList.length).toBe(true)
		})

		it('should be enabled when designation is in needApprovalList and actioned', () => {
			component.actionList = [{ wfId: 'wf-desig', action: 'APPROVE' }]
			const appData = { needApprovalList: [{ label: 'Designation', feildName: 'designation', value: 'Manager' }] }
			expect(appData.needApprovalList.length !== component.actionList.length).toBe(false)
		})

		it('should be disabled when both group and designation changed but only one is actioned', () => {
			component.actionList = [{ wfId: 'wf-group', action: 'APPROVE' }]
			const appData = {
				needApprovalList: [
					{ label: 'Group', feildName: 'group', value: 'IT' },
					{ label: 'Designation', feildName: 'designation', value: 'Manager' },
				],
			}
			expect(appData.needApprovalList.length !== component.actionList.length).toBe(true)
		})

		it('should be enabled when both group and designation are actioned', () => {
			component.actionList = [
				{ wfId: 'wf-group', action: 'APPROVE' },
				{ wfId: 'wf-desig', action: 'REJECT' },
			]
			const appData = {
				needApprovalList: [
					{ label: 'Group', feildName: 'group', value: 'IT' },
					{ label: 'Designation', feildName: 'designation', value: 'Manager' },
				],
			}
			expect(appData.needApprovalList.length !== component.actionList.length).toBe(false)
		})
	})

	describe('saveMentorProfile — error handling', () => {
		const mockUser = { userId: 'user123', rootOrgId: 'org123', roles: [{ role: 'CONTENT_CREATOR' }] }

		beforeEach(() => {
			component.userRoles = new Set(['CONTENT_CREATOR'])
		})

		it('should undo MENTOR addition and reset toggle when assign request fails', () => {
			const { throwError } = require('rxjs')
			mockUsersService.addUserToRole.mockReturnValue(throwError(() => new Error('network error')))
			const event = { checked: true, source: { checked: true } }

			component.saveMentorProfile(mockUser, event)

			expect(component.userRoles.has('MENTOR')).toBe(false)
			expect(event.source.checked).toBe(false)
			expect(mockSnackBar.open).toHaveBeenCalledWith('Error While Assign User as a Mentor')
		})

		it('should undo MENTOR removal and reset toggle when remove request fails', () => {
			const { throwError } = require('rxjs')
			mockUsersService.addUserToRole.mockReturnValue(throwError(() => new Error('network error')))
			component.userRoles = new Set(['CONTENT_CREATOR', 'MENTOR'])
			const event = { checked: false, source: { checked: false } }

			component.saveMentorProfile(mockUser, event)

			expect(component.userRoles.has('MENTOR')).toBe(true)
			expect(event.source.checked).toBe(true)
			expect(mockSnackBar.open).toHaveBeenCalledWith('Error While Removing User as a Mentor')
		})
	})

	describe('onApproveOrRejectClick — error handling', () => {
		it('should show error snackbar when handleWorkflowV2 fails', () => {
			const { throwError } = require('rxjs')
			mockApprovalSvc.handleWorkflowV2.mockReturnValue(throwError(() => new Error('server error')))

			component.onApproveOrRejectClick({ request: [] }, true)

			expect(mockSnackBar.open).toHaveBeenCalledWith('Error processing request', 'X', expect.any(Object))
		})
	})

	describe('onTransferSubmit — error handling', () => {
		it('should show error snackbar when batched workflow call fails', () => {
			const { throwError } = require('rxjs')
			mockApprovalSvc.handleWorkflowV2.mockReturnValue(throwError(() => new Error('server error')))
			component.currentFilter = 'transfers'
			component.approvalData = []
			component.actionList = []
			const wf = {
				actorUUID: 'a1', applicationId: 'app1', serviceName: 'profile', userId: 'u1', wfId: 'wf-org', deptName: 'D',
				updateFieldValues: JSON.stringify([{ toValue: { name: 'New Org' } }]),
			}

			component.onTransferSubmit({ close: jest.fn() }, { userWorkflow: { wfInfo: [wf] } })

			expect(mockSnackBar.open).toHaveBeenCalledWith('Error processing request', 'X', expect.any(Object))
		})
	})

	describe('confirmTransferRequest — error handling', () => {
		it('should show error snackbar when reject workflow call fails', () => {
			const { throwError } = require('rxjs')
			mockApprovalSvc.handleWorkflowV2.mockReturnValue(throwError(() => new Error('server error')))
			mockDialog.open.mockReturnValue({ afterClosed: () => of(true) })
			const wf = {
				actorUUID: 'a1', applicationId: 'app1', serviceName: 'profile', userId: 'u1', wfId: 'wf-org', deptName: 'D',
				updateFieldValues: JSON.stringify([{ toValue: { name: 'New Org' } }]),
			}

			component.confirmTransferRequest({}, { userWorkflow: { wfInfo: [wf] } }, { source: {} }, { close: jest.fn() })

			expect(mockSnackBar.open).toHaveBeenCalledWith('Error rejecting request', 'X', expect.any(Object))
		})
	})

	describe('loadRoles — error handling', () => {
		it('should show error snackbar when getAllRoles fails', async () => {
			const { throwError } = require('rxjs')
			mockRolesService.getAllRoles.mockReturnValue(throwError(() => new Error('network error')))

			await component.loadRoles()

			expect(mockSnackBar.open).toHaveBeenCalledWith('Error loading roles', 'X', expect.any(Object))
		})
	})

	describe('onEditUser — error handling', () => {
		it('should show error snackbar when getUserById fails', () => {
			const { throwError } = require('rxjs')
			mockUsersService.getUserById.mockReturnValue(throwError(() => new Error('not found')))
			component.designationsMeta = [{ name: 'Developer' }]

			component.onEditUser({ userId: 'user123' }, { open: jest.fn() })

			expect(mockSnackBar.open).toHaveBeenCalledWith('Error fetching user details', 'X', expect.any(Object))
		})
	})

	describe('getUerData — error handling', () => {
		it('should show error snackbar when getUserById fails', () => {
			const { throwError } = require('rxjs')
			mockUsersService.getUserById.mockReturnValue(throwError(() => new Error('not found')))
			const mockPanel = { expanded: true }

			component.getUerData({ userId: 'user123', profileDetails: {} }, mockPanel as any, 0)

			expect(mockSnackBar.open).toHaveBeenCalledWith('Error fetching user details', 'X', expect.any(Object))
		})
	})

	describe('onClickHandleWorkflow — transfers', () => {
		beforeEach(() => {
			component.currentFilter = 'transfers'
			component.actionList = []
			component.userwfData = { userInfo: { wid: 'actor1' } }
		})

		it('should add to actionList when APPROVE is selected for group field', () => {
			const field = {
				label: 'Group',
				action: undefined as any,
				wf: {
					wfId: 'wf-group',
					userId: 'user1',
					applicationId: 'app1',
					deptName: 'Dept A',
					updateFieldValues: JSON.stringify([{ toValue: { group: 'Group B' } }]),
				},
			}
			component.onClickHandleWorkflow(field, 'APPROVE')
			expect(component.actionList.length).toBe(1)
			expect(component.actionList[0].wfId).toBe('wf-group')
			expect(component.actionList[0].action).toBe('APPROVE')
		})

		it('should add to actionList when APPROVE is selected for designation field', () => {
			const field = {
				label: 'Designation',
				action: undefined as any,
				wf: {
					wfId: 'wf-desig',
					userId: 'user1',
					applicationId: 'app1',
					deptName: 'Dept A',
					updateFieldValues: JSON.stringify([{ toValue: { designation: 'Manager' } }]),
				},
			}
			component.onClickHandleWorkflow(field, 'APPROVE')
			expect(component.actionList.length).toBe(1)
			expect(component.actionList[0].wfId).toBe('wf-desig')
			expect(component.actionList[0].action).toBe('APPROVE')
		})

		it('should update existing actionList entry when same wfId is actioned again', () => {
			const field = {
				label: 'Group',
				action: 'APPROVE' as any,
				wf: {
					wfId: 'wf-group',
					userId: 'user1',
					applicationId: 'app1',
					deptName: 'Dept A',
					updateFieldValues: JSON.stringify([{ toValue: { group: 'Group B' } }]),
				},
			}
			component.actionList = [{ wfId: 'wf-group', action: 'APPROVE' }]
			component.onClickHandleWorkflow(field, 'APPROVE')
			expect(component.actionList.length).toBe(1)
		})

		it('should clear icon, actionList entry and radio when reject dialog is cancelled after prior approve', () => {
			const field = {
				label: 'Group',
				action: 'APPROVE' as any,
				wf: {
					wfId: 'wf-group',
					userId: 'user1',
					applicationId: 'app1',
					deptName: 'Dept A',
					updateFieldValues: JSON.stringify([{ toValue: { group: 'Group B' } }]),
				},
			}
			// Pre-populate actionList as if approve was already selected
			component.actionList = [{ wfId: 'wf-group', action: 'APPROVE' }]
			mockDialog.open.mockReturnValueOnce({ afterClosed: () => of(false) })

			component.onClickHandleWorkflow(field, 'REJECT')

			// field.action should be cleared — no green tick
			expect(field.action).toBeUndefined()
			// actionList entry should be removed — approve button disabled
			expect(component.actionList.find((x: any) => x.wfId === 'wf-group')).toBeUndefined()
			// radio form control should be cleared — no radio selected
			expect(component.approveUserDataForm.get('approveGroup')?.value).toBe('')
		})

		it('should clear icon and radio selection when reject dialog is cancelled with no prior action', () => {
			const field = {
				label: 'Designation',
				action: undefined as any,
				wf: {
					wfId: 'wf-desig',
					userId: 'user1',
					applicationId: 'app1',
					deptName: 'Dept A',
					updateFieldValues: JSON.stringify([{ toValue: { designation: 'Manager' } }]),
				},
			}
			mockDialog.open.mockReturnValueOnce({ afterClosed: () => of(false) })

			component.onClickHandleWorkflow(field, 'REJECT')

			expect(field.action).toBeUndefined()
			expect(component.approveUserDataForm.get('approveDesignation')?.value).toBe('')
		})

		it('should enable approve button after both group and designation are actioned', () => {
			const groupField = {
				label: 'Group',
				action: undefined as any,
				wf: {
					wfId: 'wf-group',
					userId: 'user1',
					applicationId: 'app1',
					deptName: 'Dept A',
					updateFieldValues: JSON.stringify([{ toValue: { group: 'Group B' } }]),
				},
			}
			const designationField = {
				label: 'Designation',
				action: undefined as any,
				wf: {
					wfId: 'wf-desig',
					userId: 'user1',
					applicationId: 'app1',
					deptName: 'Dept A',
					updateFieldValues: JSON.stringify([{ toValue: { designation: 'Manager' } }]),
				},
			}
			const appData = {
				needApprovalList: [
					{ label: 'Group', feildName: 'group' },
					{ label: 'Designation', feildName: 'designation' },
				],
			}

			component.onClickHandleWorkflow(groupField, 'APPROVE')
			expect(appData.needApprovalList.length !== component.actionList.length).toBe(true)

			component.onClickHandleWorkflow(designationField, 'APPROVE')
			expect(appData.needApprovalList.length !== component.actionList.length).toBe(false)
		})
	})
})