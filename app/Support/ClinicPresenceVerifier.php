<?php

namespace App\Support;

use Illuminate\Validation\DatabasePresenceVerifier;

/**
 * Makes the "exists:" and "unique:" validation rules look only inside the active clinic.
 *
 * Without it a request could attach another clinic's patient, item or payment mode by id,
 * and a name used in one clinic would be refused in the others. Users are left out on
 * purpose: usernames are shared by the single login page.
 */
class ClinicPresenceVerifier extends DatabasePresenceVerifier
{
    public const TABLES = [
        'appointments', 'cataract_surgery_records', 'communication_logs', 'consultation_diagnoses',
        'consultations', 'contact_submissions', 'daily_activities', 'departments', 'doctor_tasks', 'employee_reports', 'events',
        'expense_categories', 'expense_payments', 'expenses', 'ideas', 'information_sources',
        'inventory_items', 'items', 'job_titles', 'marketing_strategies', 'medicine_taking', 'medicines',
        'messages', 'newsletter_subscribers', 'occupations', 'office_calendar_events', 'patient_attachments',
        'patient_calling_statuses', 'patient_check_ins', 'patient_follow_ups', 'patient_item_bill_payments',
        'patient_item_bills', 'patient_item_payments', 'patient_notifications', 'patient_payment_cache',
        'patient_payment_cache_items', 'patient_waiting_times', 'patients', 'payment_channels',
        'payment_modes', 'preferences', 'referrals', 'research_plans', 'sms_campaigns', 'stocktakes',
        'surgery_record_reports',
    ];

    protected function table($table)
    {
        $query = parent::table($table);
        $clinicId = ClinicContext::id();

        if ($clinicId && in_array($table, self::TABLES, true)) {
            $query->where('clinic_id', $clinicId);
        }

        return $query;
    }
}
