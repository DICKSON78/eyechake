<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReportsTest extends TestCase
{
    use DatabaseTransactions;

    private int $clinic;
    private int $other;
    private User $director;
    private User $staff;

    protected function setUp(): void
    {
        parent::setUp();

        Http::fake();

        $this->clinic = $this->row('clinics', ['name' => 'Clinic A']);
        $this->other = $this->row('clinics', ['name' => 'Clinic B']);
        $this->director = $this->user('Director', $this->clinic);
        $this->staff = $this->user('Receptionist', $this->clinic);
    }

    public function test_monthly_report_is_saved_listed_and_edited_by_its_owner()
    {
        $id = $this->saveReport($this->staff);
        $colleague = $this->user('Cashier', $this->clinic);
        $abroad = $this->user('HR', $this->other);

        $this->as($this->staff)->getJson('/api/employee-reports?report_type=Monthly')->assertOk()->assertJsonPath('data.total', 1);
        $this->as($this->staff)->putJson("/api/employee-reports/$id", ['activities_completed' => '{"a":2}'])->assertOk();

        // A colleague sees nothing, even when asking for the owner's reports.
        $this->as($colleague)->getJson("/api/employee-reports?employee_id={$this->staff->id}")->assertOk()->assertJsonPath('data.total', 0);
        $this->as($colleague)->getJson("/api/employee-reports/$id")->assertForbidden();
        $this->as($colleague)->deleteJson("/api/employee-reports/$id")->assertForbidden();
        $this->as($abroad)->getJson("/api/employee-reports/$id")->assertNotFound();

        $report = DB::table('employee_reports')->find($id);
        $this->assertSame('{"a":2}', $report->activities_completed);
        $this->assertEquals($this->clinic, $report->clinic_id);
    }

    public function test_only_a_manager_approves_reports()
    {
        $id = $this->saveReport($this->staff);
        $this->as($this->staff)->postJson("/api/employee-reports/$id/submit")->assertOk();
        $this->as($this->staff)->postJson("/api/employee-reports/$id/approve")->assertForbidden();
        $this->as($this->director)->getJson('/api/employee-reports')->assertOk()->assertJsonPath('data.total', 1);
        $this->as($this->director)->postJson("/api/employee-reports/$id/approve")->assertOk()->assertJsonPath('data.status', 'Approved');
    }

    public function test_lead_conversion_counts_patients_who_paid()
    {
        $source = $this->row('information_sources', ['clinic_id' => $this->clinic, 'name' => 'Radio']);
        $paid = $this->patient($this->clinic, $source);
        $this->pay($paid, 30000, 2);
        $this->patient($this->clinic);
        $this->pay($this->patient($this->other), 99000, 1);

        $this->as($this->staff)->getJson('/api/crm-reports/lead-conversion-report')->assertOk()
            ->assertJsonPath('data.summary.total_leads', 2)
            ->assertJsonPath('data.summary.converted_leads', 1)
            // One payment for two items is one payment.
            ->assertJsonPath('data.summary.converted_value', 30000)
            ->assertJsonPath('data.summary.conversion_rate', 50)
            ->assertJsonPath('data.funnel.2', ['stage' => 'Paid', 'count' => 1])
            ->assertJsonCount(1, 'data.recent_conversions')
            ->assertJsonPath('data.recent_conversions.0.lead_source', 'Radio');
    }

    public function test_crm_reports_of_an_empty_clinic_are_zero()
    {
        $this->as($this->staff)->getJson('/api/crm-reports/lead-conversion-report')->assertOk()
            ->assertJsonPath('data.summary.total_leads', 0)->assertJsonCount(0, 'data.recent_conversions');
        $this->as($this->staff)->getJson('/api/crm-reports/marketing-contact-analytics')->assertOk()
            ->assertJsonPath('data.summary.total_contacts', 0)->assertJsonCount(0, 'data.contacts');
    }

    public function test_contact_analytics_uses_the_recorded_calls()
    {
        $this->patient($this->clinic);
        $called = $this->patient($this->clinic);
        $this->row('patient_calling_statuses', [
            'clinic_id' => $this->clinic, 'patient_id' => $called, 'status' => 'called',
            'called_by' => $this->staff->id, 'called_at' => now(),
        ]);

        $this->as($this->staff)->getJson('/api/crm-reports/marketing-contact-analytics')->assertOk()
            ->assertJsonPath('data.summary.called_count', 1)
            ->assertJsonPath('data.summary.not_called_count', 1)
            ->assertJsonPath('data.contacts.0.status', 'Called');
    }

    public function test_department_and_financial_reports_open()
    {
        foreach (['Optometry', 'Sales', 'CRM'] as $department) {
            $this->as($this->director)->getJson("/api/department-performance/$department")->assertOk()
                ->assertJsonPath('data.clinic_id', $this->clinic);
            $this->as($this->staff)->getJson("/api/department-performance/$department")->assertForbidden();
        }
        $this->as($this->director)->getJson('/api/reports/financial-management/dashboard')->assertOk();
        $this->as($this->user('HR', $this->clinic))->getJson('/api/employee-management/dashboard')->assertOk()
            ->assertJsonPath('data.total_employees', 3);
    }

    public function test_every_route_has_its_method()
    {
        foreach (app('router')->getRoutes() as $route) {
            if ($route->getActionName() !== 'Closure') {
                [$class, $method] = array_pad(explode('@', $route->getActionName()), 2, '__invoke');
                $this->assertTrue(method_exists($class, $method), $route->uri() . ' points to a missing method');
            }
        }
    }

    private function saveReport(User $user): int
    {
        return $this->as($user)->postJson('/api/employee-reports', [
            'report_type' => 'Monthly', 'report_date' => '2026-12-01', 'end_date' => '2026-12-31',
            'activities_completed' => '{"a":1}', 'achievements' => '',
        ])->assertCreated()->json('data.id');
    }

    private function patient(int $clinic, ?int $source = null): int
    {
        return $this->row('patients', [
            'clinic_id' => $clinic, 'first_name' => 'Asha', 'last_name' => 'Juma', 'info_source_id' => $source,
        ]);
    }

    private function pay(int $patient, int $amount, int $items): void
    {
        $clinic = DB::table('patients')->where('id', $patient)->value('clinic_id');
        $type = $this->row('item_types', ['name' => "Type $patient"]);
        $consultation = $this->row('consultation_types', ['name' => "Consultation $patient"]);
        $mode = $this->row('payment_modes', ['clinic_id' => $clinic, 'name' => 'Cash']);
        $item = $this->row('items', [
            'clinic_id' => $clinic, 'name' => 'Lens', 'code' => 'L', 'item_type_id' => $type, 'consultation_type_id' => $consultation,
        ]);
        $visit = $this->row('patient_check_ins', ['clinic_id' => $clinic, 'patient_id' => $patient, 'payment_mode_id' => $mode]);
        $cache = $this->row('patient_payment_cache', ['clinic_id' => $clinic, 'check_in_id' => $visit]);
        $payment = $this->row('patient_item_payments', ['clinic_id' => $clinic, 'amount' => $amount]);

        for ($i = 0; $i < $items; $i++) {
            $this->row('patient_payment_cache_items', [
                'clinic_id' => $clinic, 'payment_cache_id' => $cache, 'item_id' => $item, 'consultation_type_id' => $consultation,
                'payment_mode_id' => $mode, 'unit_price' => $amount / $items, 'quantity' => 1, 'item_payment_id' => $payment, 'status' => 'Paid',
            ]);
        }
    }

    private function as(User $user): self
    {
        app('auth')->forgetGuards();
        Sanctum::actingAs($user, ['*'], 'api');

        return $this;
    }

    private function user(string $role, int $clinic): User
    {
        $name = strtolower($role) . uniqid();

        return User::find($this->row('users', [
            'clinic_id' => $clinic, 'first_name' => $role, 'last_name' => 'Test', 'username' => $name,
            'password' => Hash::make('secret'), 'role' => $role, 'status' => 'Active',
        ]));
    }

    private function row(string $table, array $values): int
    {
        return DB::table($table)->insertGetId($values + ['created_at' => now(), 'updated_at' => now()]);
    }
}
