<?php

namespace Tests\Feature;

use App\Http\Services\MackSmsService;
use App\Models\Clinic;
use App\Models\User;
use App\Support\ClinicPresenceVerifier;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class ClinicIsolationTest extends TestCase
{
    use DatabaseTransactions;

    private int $a;
    private int $b;
    private User $director;
    private User $staffA;
    private User $staffB;

    protected function setUp(): void
    {
        parent::setUp();

        Http::fake();

        $this->a = $this->row('clinics', ['name' => 'Clinic A', 'sms_key' => 'shared-key']);
        $this->director = $this->user('Director', $this->a);
        $this->staffA = $this->user('Receptionist', $this->a);

        $consultation = $this->row('consultation_types', ['name' => 'Test consultation']);
        $type = $this->row('item_types', ['name' => 'Test type']);
        $this->row('preferences', ['clinic_id' => $this->a, 'key' => 'SEND_MESSAGES', 'value' => 'Yes'], false);
        $cash = $this->row('payment_modes', ['clinic_id' => $this->a, 'name' => 'Cash']);
        $this->row('payment_channels', ['clinic_id' => $this->a, 'name' => 'Cash']);
        $this->row('departments', ['clinic_id' => $this->a, 'name' => 'Optometry']);
        $drops = $this->row('items', [
            'clinic_id' => $this->a, 'name' => 'Eye drops', 'code' => 'ED-1', 'item_type_id' => $type,
            'consultation_type_id' => $consultation, 'balance' => 40, 'expiry_date' => '2030-01-01', 'is_stock_item' => 'Yes',
        ]);
        $this->row('item_prices', ['item_id' => $drops, 'payment_mode_id' => $cash, 'unit_price' => 5000]);

        $this->b = $this->as($this->director)
            ->postJson('/api/clinics', ['name' => 'Clinic B', 'copy_from_clinic_id' => $this->a])
            ->assertOk()->json('data.id');
        $this->staffB = $this->user('Receptionist', $this->b);
    }

    public function test_new_clinic_has_its_own_prices_and_no_stock()
    {
        $item = DB::table('items')->where('clinic_id', $this->b)->first();
        $mode = DB::table('payment_modes')->where('clinic_id', $this->b)->first();
        $price = DB::table('item_prices')->where('item_id', $item->id)->first();

        $this->assertSame('ED-1', $item->code);
        $this->assertEquals(0, $item->balance);
        $this->assertNull($item->expiry_date);
        $this->assertSame('Cash', $mode->name);
        $this->assertEquals($mode->id, $price->payment_mode_id);
        $this->assertEquals(5000, $price->unit_price);
        $this->assertSame('No', DB::table('preferences')->where('clinic_id', $this->b)->where('key', 'SEND_MESSAGES')->value('value'));
        $this->assertEquals(40, DB::table('items')->where('clinic_id', $this->a)->value('balance'));
    }

    public function test_new_clinic_starts_clean_unless_asked_to_copy()
    {
        $c = $this->as($this->director)->postJson('/api/clinics', ['name' => 'Clinic C'])->assertOk()->json('data.id');

        foreach (['items', 'departments', 'medicines', 'inventory_items', 'expense_categories', 'job_titles', 'patients'] as $table) {
            if (\Illuminate\Support\Facades\Schema::hasTable($table)) {
                $this->assertSame(0, DB::table($table)->where('clinic_id', $c)->count(), $table);
            }
        }
        $this->assertSame(['Cash'], DB::table('payment_modes')->where('clinic_id', $c)->pluck('name')->all());
        $this->assertSame(['Cash'], DB::table('payment_channels')->where('clinic_id', $c)->pluck('name')->all());
        $this->assertSame('No', DB::table('preferences')->where('clinic_id', $c)->where('key', 'SEND_MESSAGES')->value('value'));
    }

    public function test_employee_cannot_reach_another_clinic_even_with_the_header()
    {
        $patient = $this->registerPatient($this->staffA);
        $checkIn = $this->checkIn($this->staffA, $patient, $this->a)->assertOk()->json('data.id');

        foreach ([null, $this->a] as $header) {
            $this->as($this->staffB, $header)->getJson('/api/patients')->assertOk()->assertJsonPath('data.total', 0);
            $this->as($this->staffB, $header)->getJson("/api/patient-check-ins?clinic_id={$this->a}")->assertOk()->assertJsonPath('data.total', 0);
            $this->as($this->staffB, $header)->getJson("/api/patient-check-ins/$checkIn")->assertNotFound();
            $this->as($this->staffB, $header)->putJson("/api/patients/$patient", ['first_name' => 'Changed']);
        }
        $this->assertSame('Asha', DB::table('patients')->where('id', $patient)->value('first_name'));

        // Nor can they attach the other clinic's patient or item to a new record.
        $this->checkIn($this->staffB, $patient, $this->a)->assertStatus(422)
            ->assertJsonValidationErrors(['patient_id', 'payment_mode_id', 'items.0.item_id']);
    }

    public function test_director_works_in_the_clinic_that_is_open()
    {
        $patient = $this->registerPatient($this->director, $this->b);
        $this->checkIn($this->director, $patient, $this->b, $this->b)->assertOk();

        foreach (['patients', 'patient_check_ins', 'patient_payment_cache', 'patient_payment_cache_items', 'patient_item_payments'] as $table) {
            $this->assertSame([$this->b], DB::table($table)->pluck('clinic_id')->unique()->values()->all(), $table);
        }

        $this->as($this->staffB)->getJson('/api/patients')->assertJsonPath('data.total', 1);
        $this->as($this->staffA)->getJson('/api/patients')->assertJsonPath('data.total', 0);
        // Opening a clinic never changes where the Director is registered.
        $this->assertSame($this->a, (int) DB::table('users')->where('id', $this->director->id)->value('clinic_id'));
    }

    public function test_overview_shows_every_clinic_separately()
    {
        $this->checkIn($this->staffA, $this->registerPatient($this->staffA), $this->a, null, 2)->assertOk();
        $this->checkIn($this->staffB, $this->registerPatient($this->staffB), $this->b)->assertOk();

        $data = $this->as($this->director)->getJson('/api/director/clinics-overview')->assertOk()->json('data');
        $clinics = collect($data['clinics'])->keyBy('id');

        $this->assertEquals(10000, $clinics[$this->a]['revenue']);
        $this->assertEquals(5000, $clinics[$this->b]['revenue']);
        $this->assertEquals(1, $clinics[$this->b]['patients_seen']);
        $this->assertEquals(15000, $data['totals']['revenue']);
    }

    public function test_branch_performance_ranks_the_clinics()
    {
        $this->checkIn($this->staffA, $this->registerPatient($this->staffA), $this->a, null, 2)->assertOk();
        $this->checkIn($this->staffB, $this->registerPatient($this->staffB), $this->b)->assertOk();

        $data = $this->as($this->director)->getJson('/api/director/branch-performance')->assertOk()->json('data');
        $clinics = collect($data['clinics'])->keyBy('id');

        $this->assertEquals(10000, $clinics[$this->a]['figures']['revenue']);
        $this->assertEquals(5000, $clinics[$this->b]['figures']['revenue']);
        $this->assertSame(1, $clinics[$this->a]['rank']);
        $this->assertSame(2, $clinics[$this->b]['rank']);
        $this->assertEquals(100, $clinics[$this->a]['score_parts']['revenue']);
        $this->assertEquals(50, $clinics[$this->b]['score_parts']['revenue']);

        $this->as($this->staffA)->getJson('/api/director/branch-performance')->assertForbidden();
    }

    public function test_stock_purchases_are_kept_out_of_expenses_and_net_profit()
    {
        $this->checkIn($this->staffA, $this->registerPatient($this->staffA), $this->a, null, 2)->assertOk();

        $spend = function (string $category, bool $stock, float $amount) {
            $categoryId = $this->row('expense_categories', ['clinic_id' => $this->a, 'name' => $category, 'is_stock_purchase' => $stock]);
            $expense = $this->row('expenses', [
                'clinic_id' => $this->a, 'category_id' => $categoryId, 'total_amount' => $amount,
                'running_cost' => 1, 'improvement_cost' => 0, 'expense_date' => now()->toDateString(),
            ]);
            $this->row('expense_payments', ['clinic_id' => $this->a, 'expense_id' => $expense, 'amount' => $amount]);
        };
        $spend('Test Electricity', false, 3000);
        $spend('Test Medicines', true, 50000);

        $figures = collect($this->as($this->director)->getJson('/api/director/branch-performance')->assertOk()->json('data.clinics'))
            ->keyBy('id')[$this->a]['figures'];

        $this->assertEquals(3000, $figures['expenses']);
        $this->assertEquals(50000, $figures['stock_purchases']);
        $this->assertEquals(10000 - 3000, $figures['net']);

        $overview = $this->as($this->director)->getJson('/api/director/clinics-overview')->assertOk()->json('data.totals');
        $this->assertEquals(3000, $overview['expenses']);
        $this->assertEquals(50000, $overview['stock_purchases']);
    }

    public function test_director_sees_and_registers_employees_of_every_branch()
    {
        $c = $this->as($this->director)->postJson('/api/clinics', ['name' => 'Clinic C'])->assertOk()->json('data.id');
        $optometry = DB::table('departments')->where('clinic_id', $this->a)->where('name', 'Optometry')->value('id');

        // Registered from Clinic A, into the clean Clinic C: C gets its own Optometry department.
        $id = $this->as($this->director, $this->a)->postJson('/api/users', [
            'first_name' => 'New', 'last_name' => 'Optometrist', 'username' => 'new.opt.' . uniqid(), 'gender' => 'Female',
            'password' => 'secret123', 'role' => 'Optometrist', 'department_id' => $optometry, 'branch_id' => $c,
        ])->assertOk()->json('data.id');
        $saved = DB::table('users')->find($id);
        $this->assertEquals($c, $saved->clinic_id);
        $this->assertSame('Optometry', DB::table('departments')->where('id', $saved->department_id)->where('clinic_id', $c)->value('name'));

        // The list shows every branch with branch_id=all, each employee with their branch; the open clinic by default.
        $all = collect($this->as($this->director, $this->a)->getJson('/api/users?branch_id=all&per_page=500')->assertOk()->json('data.data'));
        $this->assertSame('Clinic C', $all->firstWhere('id', $id)['clinic']['name']);
        $this->assertNotNull($all->firstWhere('id', $this->staffB->id));
        $open = collect($this->as($this->director, $this->a)->getJson('/api/users?per_page=500')->json('data.data'));
        $this->assertNull($open->firstWhere('id', $id));
        $this->as($this->director, $this->a)->getJson("/api/users/{$this->staffB->id}")->assertOk();

        // Staff cannot widen the list or register into another branch.
        $mine = collect($this->as($this->staffA)->getJson('/api/users?branch_id=all&per_page=500')->assertOk()->json('data.data'));
        $this->assertNull($mine->firstWhere('id', $this->staffB->id));
    }

    public function test_unknown_clinic_is_refused_instead_of_using_another_one()
    {
        $this->as($this->director, 999999)->getJson('/api/patients')
            ->assertForbidden()->assertJsonPath('code', 'INVALID_CLINIC');
    }

    public function test_no_more_clinics_than_the_limit()
    {
        // Two clinics exist (A and B). With a limit of 2 a third one is refused,
        // even when an existing one is made inactive.
        config(['app.max_clinics' => 2]);
        $this->as($this->director)->putJson("/api/clinics/{$this->b}", ['status' => 'Inactive'])->assertOk();
        $this->as($this->director)->postJson('/api/clinics', ['name' => 'Clinic C'])
            ->assertStatus(422)->assertJsonFragment(['message' => 'You have reached the limit of 2 branches. To add another branch, contact your system provider.']);
        $this->assertSame(2, Clinic::count());
        $this->as($this->director)->getJson('/api/auth/user')->assertJsonPath('data.max_clinics', 2);

        config(['app.max_clinics' => 3]);
        $this->as($this->director)->postJson('/api/clinics', ['name' => 'Clinic C'])->assertOk();
        $this->assertSame(3, Clinic::count());
    }

    public function test_only_managers_manage_clinics()
    {
        foreach (['/api/clinics', '/api/director/clinics-overview'] as $url) {
            $this->as($this->staffA)->getJson($url)->assertForbidden();
        }
        $this->as($this->staffA)->postJson('/api/clinics', ['name' => 'X'])->assertForbidden();
        $this->as($this->staffA)->putJson("/api/clinics/{$this->b}", ['status' => 'Inactive'])->assertForbidden();
        $this->assertSame(2, Clinic::count());
    }

    public function test_moving_an_employee_leaves_their_records_behind()
    {
        $patient = $this->registerPatient($this->staffA);

        $this->as($this->director)->putJson("/api/users/{$this->staffA->id}", ['assigned_clinic_id' => $this->b])->assertOk();

        $this->assertSame($this->b, (int) $this->staffA->fresh()->clinic_id);
        $this->assertSame($this->a, (int) DB::table('patients')->where('id', $patient)->value('clinic_id'));
        $this->as($this->staffA->fresh())->getJson('/api/patients')->assertJsonPath('data.total', 0);
    }

    public function test_hr_manages_staff_of_own_clinic_but_not_managers()
    {
        $hr = $this->user('HR', $this->a);

        $this->as($hr)->getJson('/api/users')->assertOk();
        $this->as($hr)->getJson("/api/users/{$this->staffB->id}")->assertNotFound();
        $this->as($hr)->putJson("/api/users/{$this->staffA->id}", ['role' => 'Director'])->assertStatus(422);
        $this->as($hr)->putJson("/api/users/{$this->staffA->id}", ['assigned_clinic_id' => $this->b])->assertForbidden();
        $this->as($hr)->putJson("/api/users/{$this->director->id}", ['status' => 'Inactive'])->assertStatus(422);

        // Reception can pick a colleague, without seeing personal details.
        $row = $this->as($this->staffA)->getJson('/api/users')->assertOk()->json('data.data.0');
        $this->assertArrayNotHasKey('phone', $row);
        $this->assertArrayNotHasKey('privileges', $row);
    }

    public function test_employees_of_a_closed_clinic_cannot_work()
    {
        $this->as($this->director)->putJson("/api/clinics/{$this->b}", ['status' => 'Inactive'])->assertOk();

        $this->as($this->staffB)->getJson('/api/patients')->assertForbidden()->assertJsonPath('code', 'CLINIC_INACTIVE');
        // The last active clinic cannot be closed.
        $this->as($this->director)->putJson("/api/clinics/{$this->a}", ['status' => 'Inactive'])->assertStatus(422);

        $this->logout();
        $this->postJson('/api/auth/login', ['username' => $this->staffB->username, 'password' => 'secret123'])->assertForbidden();
        $this->postJson('/api/auth/login', ['username' => $this->staffA->username, 'password' => 'secret123'])->assertOk();
    }

    public function test_website_appointment_goes_to_the_chosen_clinic()
    {
        // The Director's token from setUp is still sent, as a signed-in browser would.
        $this->app->forgetScopedInstances();
        $input = ['first_name' => 'Juma', 'last_name' => 'Ally', 'phone' => '0700000000'];

        $this->postJson('/api/appointments', $input + ['clinic_id' => $this->b])->assertOk();
        $this->postJson('/api/appointments', $input)->assertOk();

        $this->assertSame([$this->b, $this->a], DB::table('appointments')->orderBy('id')->pluck('clinic_id')->all());
        $this->getJson('/api/public/clinics')->assertOk()->assertJsonStructure(['data' => [['id', 'name', 'address']]])
            ->assertJsonMissing(['sms_key' => 'shared-key']);
    }

    public function test_reports_need_a_login()
    {
        $this->logout();
        $this->getJson('/api/crm-reports/marketing-contact-analytics')->assertUnauthorized();
        $this->getJson('/api/restore')->assertNotFound();
    }

    /** A new table with a clinic_id must be added to the verifier, or to this list on purpose. */
    public function test_every_clinic_uses_its_own_sms_account()
    {
        $b = "/api/clinics/{$this->b}";
        $campaign = $this->row('sms_campaigns', ['clinic_id' => $this->b, 'title' => 'Offer', 'message' => 'Hi', 'type' => 'offer', 'status' => 'draft', 'created_by' => $this->staffB->id]);

        // A new clinic does not inherit an account, so it cannot spend another clinic's balance.
        $this->assertNull(DB::table('clinics')->where('id', $this->b)->value('sms_key'));
        $this->as($this->director)->getJson($b)->assertOk()->assertJsonPath('data.has_sms_account', false);
        $this->as($this->staffB)->postJson("/api/marketing/bulk-sms/$campaign/send")->assertStatus(422);
        $this->assertSame('draft', DB::table('sms_campaigns')->where('id', $campaign)->value('status'));

        $response = $this->as($this->director)->putJson($b, [
            'macksms_sender_id' => 'Clinic B', 'macksms_api_key' => 'key-b', 'macksms_secret_key' => 'secret-b',
        ])->assertOk()->assertJsonPath('data.has_sms_account', true);
        $this->assertStringNotContainsString('secret-b', $response->getContent());

        // Empty fields keep the saved keys.
        $this->as($this->director)->putJson($b, ['name' => 'Clinic B', 'macksms_api_key' => '', 'macksms_secret_key' => ''])->assertOk();
        $this->assertSame('secret-b', Clinic::find($this->b)->macksms_secret_key);
        $this->assertTrue((new MackSmsService(Clinic::find($this->b)))->isConfigured());
        $this->assertFalse((new MackSmsService(Clinic::find($this->a)))->isConfigured());
    }

    public function test_staff_cannot_change_the_lists_every_clinic_uses()
    {
        $this->as($this->staffB)->postJson('/api/diseases', ['name' => 'X', 'code' => 'X1'])->assertForbidden();
        $this->as($this->staffB)->getJson('/api/diseases')->assertOk();
        $this->as($this->director)->postJson('/api/diseases', ['name' => 'X', 'code' => 'X1'])->assertSuccessful();
    }

    public function test_validation_covers_every_clinic_table()
    {
        $notValidated = [
            'users', 'department_reports', 'department_kpi_targets', 'performance_targets', 'email_alert_settings',
            'department_performance_reports', 'department_performance_access', 'department_performance_accesses',
            'department_performance_audit_logs', 'financial_audit_logs',
        ];
        $tables = DB::table('information_schema.columns')
            ->where('table_schema', DB::getDatabaseName())->where('column_name', 'clinic_id')
            ->selectRaw('table_name as name')->pluck('name')->all();

        $this->assertSame([], array_values(array_diff($tables, ClinicPresenceVerifier::TABLES, $notValidated)));
        $this->assertSame([], array_values(array_diff(ClinicPresenceVerifier::TABLES, $tables)));
    }

    private function as(User $user, ?int $clinicId = null): self
    {
        $this->logout();
        $this->withToken($user->createToken('test')->plainTextToken);

        return $clinicId ? $this->withHeader('X-Clinic-Id', (string) $clinicId) : $this;
    }

    private function logout(): void
    {
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->app['auth']->shouldUse('web'); // auth:api leaves itself as the default guard
        $this->app->forgetScopedInstances();
    }

    private function registerPatient(User $user, ?int $clinicId = null): int
    {
        return $this->as($user, $clinicId)->postJson('/api/patients', [
            'first_name' => 'Asha', 'last_name' => 'Juma', 'gender' => 'Female', 'phone' => '0711111111',
            'payment_mode_id' => DB::table('payment_modes')->where('clinic_id', $clinicId ?? $user->clinic_id)->value('id'),
        ])->assertSuccessful()->json('data.id');
    }

    private function checkIn(User $user, int $patient, int $itemsOf, ?int $clinicId = null, int $quantity = 1)
    {
        $mode = DB::table('payment_modes')->where('clinic_id', $itemsOf)->value('id');

        return $this->as($user, $clinicId)->postJson('/api/patient-check-ins', [
            'patient_id' => $patient,
            'payment_mode_id' => $mode,
            'mode' => 'invoice',
            'items' => [[
                'item_id' => DB::table('items')->where('clinic_id', $itemsOf)->value('id'),
                'payment_mode_id' => $mode,
                'quantity' => $quantity,
            ]],
        ]);
    }

    private function user(string $role, int $clinicId): User
    {
        static $n = 0;
        $n++;
        $id = $this->row('users', [
            'first_name' => $role, 'last_name' => "No$n", 'username' => "user$n", 'role' => $role,
            'password' => Hash::make('secret123'), 'clinic_id' => $clinicId, 'status' => 'Active',
        ]);

        return User::findOrFail($id);
    }

    private function row(string $table, array $values, bool $timestamps = true): int
    {
        if ($timestamps && Schema::hasColumn($table, 'created_at')) {
            $values += ['created_at' => now(), 'updated_at' => now()];
        }

        return DB::table($table)->insertGetId($values);
    }
}
