<?php

namespace App\Http\Controllers;

use App\Http\Traits\ApiResponse;
use App\Models\EmployeeReport;
use App\Models\User;
use App\Support\ClinicContext;
use Carbon\Carbon;
use Illuminate\Http\Response;

class EmployeeManagementDashboardController extends Controller
{
    use ApiResponse;

    public function __invoke()
    {
        $employees = User::where('clinic_id', ClinicContext::id());

        return $this->sendResponse([
            'total_employees' => (clone $employees)->count(),
            'active_employees' => (clone $employees)->where('status', 'Active')->count(),
            'reports_this_month' => EmployeeReport::where('created_at', '>=', Carbon::now()->startOfMonth())->count(),
            'recent_employees' => (clone $employees)->latest()->limit(5)->get()->map(fn (User $user) => [
                'id' => $user->id,
                'name' => trim("{$user->first_name} {$user->last_name}"),
                'role' => $user->role,
                'created_at' => optional($user->created_at)->format('Y-m-d'),
            ]),
        ], Response::HTTP_OK, 'Employee dashboard retrieved successfully.');
    }
}
