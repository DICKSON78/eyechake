<?php

namespace App\Support;

use App\Models\UserPrivilege;

/**
 * Answers "may this user do X?" the same way the privilege middleware does, so a controller
 * can check a privilege for one branch of an action (for example a bill write-off).
 */
class Privileges
{
    public const ROLE_FALLBACK = [
        'Admin'            => ['*'],
        'Director'         => ['*'],
        'Receptionist'     => ['dashboard', 'reception', 'receptionist_monthly_report'],
        'Cashier'          => ['dashboard', 'payment_center', 'cashier_monthly_report', 'clear_pending_bill'],
        'Doctor'           => ['dashboard', 'consultation_room', 'optometrist_monthly_report', 'optometry_report_card'],
        'Optometrist'      => ['dashboard', 'consultation_room', 'optometrist_monthly_report', 'optometry_report_card'],
        'Optician'         => ['dashboard', 'optician_center', 'dispensing'],
        'Pharmacist'       => ['dashboard', 'medicine_center', 'dispensing'],
        'Sales Manager'    => ['dashboard', 'sales_center', 'sales_management', 'sales', 'sales_manager_monthly_report', 'sales_report_card'],
        'Sales'            => ['dashboard', 'sales_center', 'sales_management', 'sales', 'sales_report_card'],
        'Storekeeper'      => ['dashboard', 'inventory_management'],
        'Inventory Manager'=> ['dashboard', 'inventory_management'],
        'Accountant'       => ['dashboard', 'financial_management'],
        'Finance Manager'  => ['dashboard', 'financial_management'],
        'HR'               => ['dashboard', 'employee_management', 'user_management'],
        'Marketing'        => ['dashboard', 'marketing', 'marketing_operations_monthly_report', 'office_calendar', 'crm_reports'],
        'Marketing Manager'=> ['dashboard', 'marketing', 'marketing_operations_monthly_report', 'office_calendar', 'crm_reports'],
    ];

    /** Admin and Director are trusted with everything. */
    public static function isManager($user): bool
    {
        return $user && ($user->role === 'Admin' || $user->role === 'Director' || $user->is_admin);
    }

    /** True when the user holds any of the given privileges ("a|b" or an array). */
    public static function has($user, $privileges): bool
    {
        if (!$user) {
            return false;
        }
        if (self::isManager($user)) {
            return true;
        }

        $wanted = is_array($privileges) ? $privileges : explode('|', $privileges);
        $held = array_merge(
            self::ROLE_FALLBACK[$user->role] ?? ['dashboard'],
            UserPrivilege::getPrivilegesAsArray($user->id)
        );

        return (bool) array_intersect($wanted, $held);
    }
}
