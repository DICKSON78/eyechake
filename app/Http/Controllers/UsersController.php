<?php

namespace App\Http\Controllers;

use App\Http\Requests;
use App\Models\User;
use App\Models\UserPrivilege;
use App\Support\ClinicContext;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class UsersController extends Controller
{
    use \App\Http\Traits\ApiResponse;

    /**
     * Display a listing of the resource.
     *
     * @param  \Illuminate\Http\Request  $request
     * @return \Illuminate\Http\Response
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $per_page = $request->per_page ?? 25;
        // Staff see their own clinic. The Director/Admin see the open clinic by default (lists that
        // pick a colleague rely on it), every branch with branch_id=all, or one chosen branch.
        $clinic_id = ClinicContext::id();
        if ($user->canManageClinics() && $request->filled('branch_id')) {
            $clinic_id = $request->branch_id === 'all' ? null : (int) $request->branch_id;
        }

        // Everyone may pick a colleague from the list, but personal details and access
        // rights are only for those who manage employees.
        $manages_employees = $this->managesEmployees($user);

        $data = User::with($manages_employees ? ['job_title', 'department', 'creator', 'clinic:id,name'] : ['clinic:id,name'])
            ->when(!$manages_employees, function ($query) {
                $query->select(['id', 'clinic_id', 'first_name', 'middle_name', 'last_name', 'designation', 'role', 'status']);
            })
            ->when($clinic_id, function ($query) use ($clinic_id) {
                $query->where('clinic_id', $clinic_id);
            })
            ->when($request->name, function ($query) use ($request) {
                $query->whereRaw("CONCAT_WS(' ', first_name, middle_name, last_name) LIKE ?", ['%' . $request->name . '%']);
            })
            ->when($request->employee_number, function ($query) use ($request) {
                $query->where('employee_number', 'like', '%' . $request->employee_number . '%');
            })
            ->when($request->gender, function ($query) use ($request) {
                $query->where('gender', $request->gender);
            })
            // Departments and job titles are per clinic: match by name so the filter works across branches.
            ->when($request->department_id, function ($query) use ($request) {
                $query->whereIn('department_id', DB::table('departments')
                    ->where('name', DB::table('departments')->where('id', $request->department_id)->value('name'))->pluck('id'));
            })
            ->when($request->job_title_id, function ($query) use ($request) {
                $query->whereIn('job_title_id', DB::table('job_titles')
                    ->where('name', DB::table('job_titles')->where('id', $request->job_title_id)->value('name'))->pluck('id'));
            })
            ->when($request->designation, function ($query) use ($request) {
                $query->where('designation', $request->designation);
            })
            ->when($request->status, function ($query) use ($request) {
                $query->where('status', $request->status);
            })
            ->when($request->q, function ($query) use ($request) {
                $query->where(function ($q) use ($request) {
                    $q->where('first_name', 'like', '%' . $request->q . '%')
                      ->orWhere('last_name', 'like', '%' . $request->q . '%')
                      ->orWhere('username', 'like', '%' . $request->q . '%')
                      ->orWhere('phone', 'like', '%' . $request->q . '%');
                });
            })
            ->orderBy('first_name', 'asc')
            ->paginate($per_page);
        if ($manages_employees) {
            $data->getCollection()->transform(function ($user) { $user->append('privileges'); return $user; });
        }

        return $this->sendResponse($data, Response::HTTP_OK, 'Success.');
    }

    /**
     * Store a newly created resource in storage.
     *
     * @param  \Illuminate\Http\Request $request
     * @return \Illuminate\Http\Response
     */
    public function store(Request $request)
    {
        $user = $request->user();
        // The Director/Admin choose the branch; everyone else registers into their own clinic.
        $clinic_id = $user->canManageClinics() && $request->filled('branch_id')
            ? (int) $request->branch_id
            : ClinicContext::id();

        $validationRules = [
            'branch_id' => 'nullable|integer|exists:clinics,id',
            'first_name' => 'required|string|max:255',
            'middle_name' => 'nullable|string|max:255',
            'last_name' => 'required|string|max:255',
            'username' => 'required|string|unique:users,username|max:255',
            'gender' => 'required|in:Male,Female',
            'date_of_birth' => 'nullable|date_format:Y-m-d',
            'phone' => 'nullable|string|max:20',
            'national_id' => 'nullable|string|max:50',
            'designation' => 'nullable|in:Doctor,Other',
            'department_id' => 'nullable|exists:departments,id',
            'job_title_id' => 'nullable|exists:job_titles,id',
            'employee_number' => 'nullable|string|unique:users,employee_number|max:50',
            'password' => 'required|string|min:6',
            'role' => 'sometimes|string|max:50',
            'privileges' => 'sometimes|array',
            'status' => 'sometimes|required|in:Active,Inactive',
        ];

        $request->validate($validationRules);
        $this->guardManagerRoles($request);

        $input = $request->except('password', 'privileges', 'clinic_id', 'assigned_clinic_id', 'branch_id');
        $input['clinic_id'] = $clinic_id;
        // The form lists the open clinic's departments and job titles: use the chosen branch's own.
        if ($clinic_id !== (int) ClinicContext::id()) {
            $input['department_id'] = $this->sameNameInClinic('departments', $request->department_id, $clinic_id);
            $input['job_title_id'] = $this->sameNameInClinic('job_titles', $request->job_title_id, $clinic_id);
        }
        $input['created_by'] = $user->id;
        $input['password'] = \Illuminate\Support\Facades\Hash::make($request->password);

        $data = DB::transaction(function () use ($input, $request) {
            $user = User::create($input);

            if ($user && $request->has('privileges')) {
                $normalized = $this->normalizePrivilegesInput($request->input('privileges', []));
                Log::info('Saving privileges for new user', [
                    'user_id'    => $user->id,
                    'username'   => $user->username,
                    'privileges' => $normalized,
                ]);
                UserPrivilege::updateFromArray($user->id, $normalized);
            }

            return $user;
        });

        return $this->sendResponse($data, Response::HTTP_OK, 'Created successfully.');
    }

    /**
     * Display the specified resource.
     *
     * @param  int $id
     * @return \Illuminate\Http\Response
     */
    public function show($id)
    {
        $data = $this->employees()->with(['job_title', 'creator', 'clinic:id,name'])->findOrFail($id);
        $data->append('privileges');
        // Privileges are returned as array via the getPrivilegesAttribute accessor
        return $this->sendResponse($data, Response::HTTP_OK, 'Success.');
    }

    /**
     * Update the specified resource in storage.
     *
     * @param  \Illuminate\Http\Request  $request
     * @param  int $id
     * @return \Illuminate\Http\Response
     */
    public function update(Request $request, $id)
    {
        try {
            Log::info('User update attempt', [
                'user_id' => $id,
                'request_data' => $request->except('password'),
                'has_password' => $request->has('password'),
            ]);

            $data = $this->employees()->findOrFail($id);

            // Only validate password if it's being updated
            $rules = [
                'first_name'      => 'sometimes|required|string|max:255',
                'middle_name'     => 'sometimes|nullable|string|max:255',
                'last_name'       => 'sometimes|required|string|max:255',
                'email'           => 'sometimes|required|email|max:255|unique:users,email,' . $id,
                'phone'           => 'sometimes|nullable|string|max:20',
                'date_of_birth'   => 'sometimes|nullable|date_format:Y-m-d',
                'national_id'     => 'sometimes|nullable|string|max:50',
                'designation'     => 'sometimes|nullable|in:Doctor,Other',
                'department_id'   => 'sometimes|nullable|exists:departments,id',
                'job_title_id'    => 'sometimes|nullable|exists:job_titles,id',
                'employee_number' => 'sometimes|nullable|unique:users,employee_number,' . $id,
                'status'          => 'sometimes|required|in:Active,Inactive',
                'role'            => 'sometimes|string|max:50',
                'privileges'      => 'sometimes|array',
                'assigned_clinic_id' => 'sometimes|nullable|integer|exists:clinics,id',
            ];
            
            if ($request->has('password') && $request->password !== '') {
                $rules['password'] = 'required|string|min:6';
            }
            
            Log::info('Validation rules', ['rules' => $rules]);
            $request->validate($rules);
            $this->guardManagerRoles($request, $data);

            // Never let password silently overwrite via mass-assignment.
            // Always exclude it from the general update; handle it explicitly below.
            $input = $request->except(['privileges', 'password', 'clinic_id', 'assigned_clinic_id']);

            // Moving an employee to another clinic. Records they made stay where they were made.
            $new_clinic_id = (int) $request->assigned_clinic_id;
            if ($new_clinic_id && $new_clinic_id !== (int) $data->clinic_id) {
                if (!$request->user()->canManageClinics()) {
                    return $this->sendError('Only the Director or an Admin can move an employee to another clinic.', Response::HTTP_FORBIDDEN);
                }
                $input['clinic_id'] = $new_clinic_id;
            }

            // The form lists the open clinic's departments and job titles; the employee's branch
            // may be another one, so keep them pointing at that branch's own lists.
            $target_clinic = (int) ($input['clinic_id'] ?? $data->clinic_id);
            if ($target_clinic !== (int) ClinicContext::id() || $target_clinic !== (int) $data->clinic_id) {
                $input['department_id'] = $this->sameNameInClinic('departments', $request->has('department_id') ? $request->department_id : $data->department_id, $target_clinic);
                $input['job_title_id'] = $this->sameNameInClinic('job_titles', $request->has('job_title_id') ? $request->job_title_id : $data->job_title_id, $target_clinic);
            }

            // Only update password when caller explicitly sends a non-empty value.
            if ($request->filled('password') && strlen($request->password) >= 6) {
                $input['password'] = Hash::make($request->password);
            }

            $data->update($input);

            if ($request->has('privileges')) {
                $normalized = $this->normalizePrivilegesInput($request->input('privileges', []));
                Log::info('Updating privileges for user', [
                    'user_id'    => $data->id,
                    'username'   => $data->username,
                    'privileges' => $normalized,
                ]);
                UserPrivilege::updateFromArray($data->id, $normalized);
                $saved = UserPrivilege::getPrivilegesAsArray($data->id);
                Log::info('Privileges updated successfully', [
                    'user_id' => $data->id,
                    'saved'   => $saved,
                ]);
            }

            return $data;
        } catch (ValidationException $e) {
            Log::warning('User update validation failed', [
                'user_id' => $id,
                'errors' => $e->errors(),
                'request_data' => $request->except(['password', 'privileges']),
            ]);
            return $this->sendError(
                'Validation failed. Please check all required fields.',
                Response::HTTP_UNPROCESSABLE_ENTITY,
                $e->errors()
            );
        } catch (Exception $e) {
            Log::error('User update failed', [
                'message' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
                'request' => $request->except('password'),
            ]);
            return $this->sendError(
                'Failed to save changes: ' . $e->getMessage(),
                Response::HTTP_INTERNAL_SERVER_ERROR
            );
        }
    }

    /**
     * Remove the specified resource from storage.
     *
     * @param  int $id
     * @return \Illuminate\Http\Response
     */
    public function destroy($id)
    {
        //
    }

    private function managesEmployees(User $user): bool
    {
        return $user->canManageClinics()
            || $user->role === 'HR'
            || in_array('employee_management', UserPrivilege::getPrivilegesAsArray($user->id), true);
    }

    /** Admin and Director see every clinic, so only they can hand out or edit those roles. */
    private function guardManagerRoles(Request $request, ?User $target = null): void
    {
        if ($request->user()->canManageClinics()) {
            return;
        }

        $privileges = $request->has('privileges') ? $this->normalizePrivilegesInput($request->input('privileges')) : [];

        if (in_array($request->role, ['Admin', 'Director'], true)
            || in_array('director', $privileges, true)
            || $target?->canManageClinics()) {
            throw ValidationException::withMessages([
                'role' => 'Only the Director or an Admin can manage Admin and Director accounts.',
            ]);
        }
    }

    /** The Director/Admin manage the employees of every branch; others only their own clinic's. */
    private function employees()
    {
        return User::query()->when(
            !request()->user()->canManageClinics(),
            fn ($query) => $query->where('clinic_id', ClinicContext::id())
        );
    }

    /**
     * The other clinic's department or job title with the same name. A clinic that does not have
     * it yet (a new, clean branch) gets it, so the employee keeps the department they work in.
     */
    private function sameNameInClinic(string $table, $id, int $clinicId)
    {
        $source = $id ? DB::table($table)->where('id', $id)->first() : null;
        if (!$source) {
            return null;
        }
        if ((int) $source->clinic_id === $clinicId) {
            return $source->id;
        }

        return DB::table($table)->where('clinic_id', $clinicId)->where('name', $source->name)->value('id')
            ?? DB::table($table)->insertGetId([
                'clinic_id' => $clinicId,
                'name' => $source->name,
                'description' => $source->description,
                'status' => 'Active',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
    }

    /**
     * Normalize privileges input for storage.
     *
     * @param  array|string $privileges
     * @return array
     */
    private function normalizePrivilegesInput($privileges, $default = [])
    {
        if (is_string($privileges)) {
            $privileges = explode(',', $privileges);
        }

        return array_map('trim', $privileges);
    }

    /**
     * Get default privileges based on role
     */
    private function getDefaultPrivilegesForRole(string $role): array
    {
        $rolePrivileges = [
            'Admin'             => ['dashboard', 'reception', 'payment_center', 'consultation_room', 'optician_center', 'medicine_center', 'procedure_room', 'inventory_management', 'financial_management', 'employee_management', 'settings', 'marketing', 'sales_center', 'sales_management', 'director', 'office_calendar', 'dispensing', 'other_dispensing', 'receptionist_monthly_report', 'cashier_monthly_report', 'optometrist_monthly_report', 'sales_manager_monthly_report', 'marketing_operations_monthly_report', 'optometry_report_card', 'sales_report_card', 'crm_report_card', 'crm_reports', 'user_management', 'clear_pending_bill'],
            'Director'          => ['dashboard', 'reception', 'payment_center', 'consultation_room', 'optician_center', 'medicine_center', 'procedure_room', 'inventory_management', 'financial_management', 'employee_management', 'settings', 'marketing', 'sales_center', 'sales_management', 'director', 'office_calendar', 'dispensing', 'other_dispensing', 'receptionist_monthly_report', 'cashier_monthly_report', 'optometrist_monthly_report', 'sales_manager_monthly_report', 'marketing_operations_monthly_report', 'optometry_report_card', 'sales_report_card', 'crm_report_card', 'crm_reports', 'user_management', 'clear_pending_bill'],
            'Receptionist'      => ['dashboard', 'reception', 'receptionist_monthly_report'],
            'Cashier'           => ['dashboard', 'payment_center', 'cashier_monthly_report', 'clear_pending_bill'],
            'Doctor'            => ['dashboard', 'consultation_room', 'optometrist_monthly_report', 'optometry_report_card', 'consultation_reports'],
            'Optometrist'       => ['dashboard', 'consultation_room', 'optometrist_monthly_report', 'optometry_report_card', 'consultation_reports'],
            'Optician'          => ['dashboard', 'optician_center', 'dispensing'],
            'Pharmacist'        => ['dashboard', 'medicine_center', 'dispensing'],
            'Sales Manager'     => ['dashboard', 'sales_center', 'sales_management', 'sales_manager_monthly_report', 'sales_report_card'],
            'Sales'             => ['dashboard', 'sales_center', 'sales_management', 'sales_report_card'],
            'Storekeeper'       => ['dashboard', 'inventory_management'],
            'Inventory Manager' => ['dashboard', 'inventory_management'],
            'Accountant'        => ['dashboard', 'financial_management'],
            'Finance Manager'   => ['dashboard', 'financial_management'],
            'HR'                => ['dashboard', 'employee_management', 'user_management'],
            'Marketing'         => ['dashboard', 'marketing', 'marketing_operations_monthly_report', 'office_calendar', 'crm_reports'],
            'Marketing Manager' => ['dashboard', 'marketing', 'marketing_operations_monthly_report', 'office_calendar', 'crm_reports'],
            'Client'            => ['dashboard'],
        ];

        return $rolePrivileges[$role] ?? ['dashboard'];
    }
}
