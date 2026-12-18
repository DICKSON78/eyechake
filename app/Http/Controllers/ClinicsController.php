<?php

namespace App\Http\Controllers;

use App\Http\Traits\ApiResponse;
use App\Models\Clinic;
use App\Services\ClinicProvisioner;
use App\Support\ClinicContext;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

/** Clinics are managed by the Director and Admin only (see the clinics.manage middleware). */
class ClinicsController extends Controller
{
    use ApiResponse;

    public function index(Request $request)
    {
        $request->validate([
            'per_page' => 'sometimes|integer|min:1',
            'page' => 'sometimes|integer|min:1',
        ]);

        $data = Clinic::query()
            ->when($request->status, fn ($query, $status) => $query->where('status', $status))
            ->when($request->q, function ($query, $q) {
                $query->where(function ($query) use ($q) {
                    $query->where('name', 'like', '%' . $q . '%')
                        ->orWhere('phone', 'like', '%' . $q . '%')
                        ->orWhere('email', 'like', '%' . $q . '%');
                });
            })
            ->orderBy('id')
            ->paginate($request->per_page ?? 25);
        $data->append('has_sms_account');

        return $this->sendResponse($data, Response::HTTP_OK, 'Success.');
    }

    /** Clinics a website visitor can book at. Public, so only what is already advertised. */
    public function publicIndex()
    {
        $data = Clinic::where('status', 'Active')->orderBy('id')->get(['id', 'name', 'address']);

        return $this->sendResponse($data, Response::HTTP_OK, 'Success.');
    }

    public function store(Request $request, ClinicProvisioner $provisioner)
    {
        $input = $request->validate([
            'name' => 'required|string|max:255|unique:clinics,name',
            'phone' => 'nullable|string|max:255',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string|max:255',
            // Empty or 0: start clean, like a new system.
            'copy_from_clinic_id' => 'nullable|integer|min:0',
        ]);

        $max = (int) config('app.max_clinics');
        if ($max > 0 && Clinic::count() >= $max) {
            return $this->sendError(
                "You have reached the limit of {$max} branches. To add another branch, contact your system provider.",
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        $source = $request->copy_from_clinic_id ? Clinic::findOrFail($request->copy_from_clinic_id) : null;
        unset($input['copy_from_clinic_id']);

        $data = $provisioner->create($input, $source, $request->user()->id);

        return $this->sendResponse($data, Response::HTTP_OK, 'Clinic created successfully.');
    }

    public function show($id)
    {
        return $this->sendResponse(Clinic::findOrFail($id)->append('has_sms_account'), Response::HTTP_OK, 'Success.');
    }

    public function update(Request $request, $id)
    {
        $data = Clinic::findOrFail($id);

        $input = $request->validate([
            'name' => 'sometimes|required|string|max:255|unique:clinics,name,' . $data->id,
            'phone' => 'nullable|string|max:255',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string|max:255',
            'status' => 'sometimes|required|in:Active,Inactive',
            'macksms_sender_id' => 'nullable|string|max:11',
            'macksms_api_key' => 'nullable|string|max:255|required_with:macksms_secret_key',
            'macksms_secret_key' => 'nullable|string|max:255|required_with:macksms_api_key',
        ]);

        // The saved keys are never shown, so an empty field means "not changed".
        foreach (['macksms_api_key', 'macksms_secret_key'] as $key) {
            if (empty($input[$key])) {
                unset($input[$key]);
            }
        }

        if (($input['status'] ?? null) === 'Inactive'
            && !Clinic::where('status', 'Active')->whereKeyNot($data->id)->exists()) {
            throw ValidationException::withMessages([
                'status' => 'At least one clinic must stay active.',
            ]);
        }

        $data->update($input);

        return $this->sendResponse($data->append('has_sms_account'), Response::HTTP_OK, 'Saved successfully.');
    }
}
