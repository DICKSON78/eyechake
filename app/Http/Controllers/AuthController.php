<?php

namespace App\Http\Controllers;

use App\Http\Traits\ApiResponse;
use App\Models\Clinic;
use App\Models\Department;
use App\Models\Preference;
use App\Models\UserPrivilege;
use App\Support\ClinicContext;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB; // Added DB facade
use App\Models\User; // Added User model

class AuthController extends Controller
{
    use ApiResponse;

    public function login(Request $request)
    {
        $request->validate([
            'username' => 'required',
            'password' => 'required',
        ]);

        // Set very aggressive timeout to prevent hanging
        set_time_limit(15);
        ini_set('max_execution_time', 15);

        try {
            // Quick database connection test with timeout
            $pdo = null;
            try {
                $pdo = DB::connection()->getPdo();
                if (!$pdo) {
                    throw new \Exception('Database connection failed');
                }
            } catch (\Exception $e) {
                return $this->sendResponse(
                    null,
                    Response::HTTP_SERVICE_UNAVAILABLE,
                    'Database connection failed. Please check your database configuration.'
                );
            }

            $credentials = $request->only('username', 'password');

            // Use a more direct approach to check user
            $user = User::where('username', $credentials['username'])
                       ->where('status', 'Active')
                       ->first();

            if (!$user) {
                return $this->sendResponse(
                    null,
                    Response::HTTP_UNAUTHORIZED,
                    'User not found or inactive.'
                );
            }

            // Check password manually
            if (!Hash::check($credentials['password'], $user->password)) {
                return $this->sendResponse(
                    null,
                    Response::HTTP_UNAUTHORIZED,
                    'Incorrect password.'
                );
            }

            // Employees of a closed clinic cannot work; the Director still can.
            if (!$user->canManageClinics() && $user->clinic?->status !== 'Active') {
                return $this->sendResponse(
                    null,
                    Response::HTTP_FORBIDDEN,
                    'Your clinic is not active. Please contact the Director.'
                );
            }

            // Login the user
            Auth::login($user);

            // Create token
            $token = $user->createToken('MyApp', ['*'], now()->addDays(7))->plainTextToken;

            // Eager-load relations commonly needed on the client
            $user->load(['department', 'job_title', 'clinic']);

            // Attach clinic preferences if clinic exists
            if ($user->clinic) {
                $user->clinic->preferences = Preference::where('clinic_id', $user->clinic->id)
                    ->get(['id', 'clinic_id', 'key', 'value']);
            } else {
                $user->clinic = new \stdClass();
                $user->clinic->preferences = collect();
            }

            // Build normalized privileges object: { key: true }
            // Use the new UserPrivilege model methods that handle the boolean column structure
            $normalized = new \stdClass();

            try {
                $privilegesArray = UserPrivilege::getPrivilegesAsArray($user->id);
                foreach ($privilegesArray as $privilege) {
                    $normalized->$privilege = true;
                }
            } catch (\Exception $privEx) {
                // If privilege loading fails completely, set empty privileges
                \Log::error('Error loading user privileges: ' . $privEx->getMessage(), [
                    'user_id' => $user->id,
                    'trace' => $privEx->getTraceAsString()
                ]);
                $normalized = new \stdClass();
            }
            
            // Set privileges using setAttribute to override the accessor
            $user->setAttribute('privileges', $normalized);

            return $this->sendResponse([
                'token' => $token,
                'user' => $user
            ], Response::HTTP_OK, 'Logged in successfully.');

        } catch (\Illuminate\Database\QueryException $e) {
            \Log::error('Database error during login: ' . $e->getMessage());
            return $this->sendResponse(
                null,
                Response::HTTP_SERVICE_UNAVAILABLE,
                'Database error. Please try again.'
            );
        } catch (\Exception $e) {
            \Log::error('Login error: ' . $e->getMessage());
            return $this->sendResponse(
                null,
                Response::HTTP_INTERNAL_SERVER_ERROR,
                'An error occurred during login. Please try again.'
            );
        }
    }

    public function changePassword(Request $request)
    {
        $request->validate([
            'current_password' => 'required',
            'new_password' => 'required',
        ]);

        $user = $request->user();

        if (Hash::check($request->current_password, $user->password)) {
            $user->password = Hash::make($request->new_password);
            $user->save();

            return $this->sendResponse($user, Response::HTTP_OK, 'Password changed successfully.');
        }

        return $this->sendResponse(
            null,
            Response::HTTP_UNPROCESSABLE_ENTITY,
            'Incorrect current password.'
        );
    }

    public function getAuthUser(Request $request)
    {
        $user = $request->user();
        
        // Use eager loading to reduce database queries
        $user->load(['department', 'job_title', 'clinic']);
        
        // Load clinic preferences only if clinic exists
        if ($user->clinic) {
            $user->clinic->preferences = Preference::where('clinic_id', $user->clinic->id)
                ->get(['id', 'clinic_id', 'key', 'value']);
        } else {
            $user->clinic = new \stdClass();
            $user->clinic->preferences = collect();
        }
        
        // Load user privileges using the new UserPrivilege model methods
        $normalized = new \stdClass();

        try {
            $privilegesArray = UserPrivilege::getPrivilegesAsArray($user->id);
            foreach ($privilegesArray as $privilege) {
                $normalized->$privilege = true;
            }
        } catch (\Exception $privEx) {
            // If privilege loading fails completely, set empty privileges
            \Log::error('Error loading user privileges: ' . $privEx->getMessage(), [
                'user_id' => $user->id,
                'trace' => $privEx->getTraceAsString()
            ]);
            $normalized = new \stdClass();
        }

        // Set privileges using setAttribute to override the accessor
        $user->setAttribute('privileges', $normalized);

        // Used by the clinic switcher. Set on the array, not the model, so it is never saved.
        $data = $user->toArray();
        $data['home_clinic_id'] = ClinicContext::homeId();
        $data['can_manage_clinics'] = $user->canManageClinics();
        $data['clinics'] = $user->canManageClinics()
            ? Clinic::orderBy('id')->get(['id', 'name', 'status'])
            : [];
        // 0 = no limit. The New Clinic button closes when the limit is reached.
        $data['max_clinics'] = (int) config('app.max_clinics');

        return $this->sendResponse($data, Response::HTTP_OK, 'Success.');
    }
}
