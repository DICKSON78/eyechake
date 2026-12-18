<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * The money controls that let staff work without waiting for the Director: what has no
 * legitimate reason is blocked, what is unusual needs a reason and lands on the review list.
 */
class FinancialControlsTest extends TestCase
{
    use DatabaseTransactions;

    private int $clinic;
    private int $channel;
    private int $mode;
    private int $item;
    private User $director;
    private User $cashier;
    private User $receptionist;
    private User $pharmacist;

    protected function setUp(): void
    {
        parent::setUp();

        Http::fake();

        $this->clinic = $this->row('clinics', ['name' => 'Clinic A']);
        $this->director = $this->user('Director');
        $this->cashier = $this->user('Cashier');
        $this->receptionist = $this->user('Receptionist');
        $this->pharmacist = $this->user('Pharmacist');

        $consultation = $this->row('consultation_types', ['name' => 'Pharmacy']);
        $type = $this->row('item_types', ['name' => 'Drops']);
        $this->row('preferences', ['clinic_id' => $this->clinic, 'key' => 'SEND_MESSAGES', 'value' => 'No'], false);
        $this->mode = $this->row('payment_modes', ['clinic_id' => $this->clinic, 'name' => 'Cash']);
        $this->channel = $this->row('payment_channels', ['clinic_id' => $this->clinic, 'name' => 'Cash']);
        $this->item = $this->row('items', [
            'clinic_id' => $this->clinic, 'name' => 'Eye drops', 'code' => 'ED-1', 'item_type_id' => $type,
            'consultation_type_id' => $consultation, 'balance' => 40, 'is_stock_item' => 'Yes',
        ]);
        $this->row('item_prices', ['item_id' => $this->item, 'payment_mode_id' => $this->mode, 'unit_price' => 10000]);
    }

    public function test_an_item_cannot_be_paid_twice_or_by_someone_without_the_cashier_privilege()
    {
        [$cache, $line] = $this->visit();
        $pay = ['payment_channel_id' => $this->channel, 'payment_cache_id' => $cache, 'items' => [$line]];

        $this->as($this->receptionist)->postJson('/api/patient-payment-cache-items/make-cash-payment', $pay)->assertForbidden();
        $this->as($this->cashier)->postJson('/api/patient-payment-cache-items/make-cash-payment', $pay)->assertOk();
        $this->as($this->cashier)->postJson('/api/patient-payment-cache-items/make-cash-payment', $pay)
            ->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'Already paid'));
        $this->as($this->cashier)->postJson('/api/patient-payment-cache-items/create-bill', $pay)->assertStatus(422);

        $this->assertSame(1, DB::table('patient_item_payments')->count());
        $this->assertEquals(20000, DB::table('patient_item_payments')->value('amount'));
    }

    public function test_discounts_are_limited_and_large_ones_need_a_reason_and_are_logged()
    {
        [$cache, $line] = $this->visit();
        $pay = ['payment_channel_id' => $this->channel, 'payment_cache_id' => $cache, 'items' => [$line]];

        $this->as($this->cashier)->postJson('/api/patient-payment-cache-items/make-cash-payment', $pay + ['discount' => 25000])
            ->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'cannot be more than the amount'));
        $this->as($this->cashier)->postJson('/api/patient-payment-cache-items/make-cash-payment', $pay + ['discount' => 5000])
            ->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'needs a reason'));
        $this->assertSame(0, DB::table('patient_item_payments')->count());

        $this->as($this->cashier)->postJson('/api/patient-payment-cache-items/make-cash-payment', $pay + ['discount' => 5000, 'discount_reason' => 'Staff relative'])
            ->assertOk();

        $log = DB::table('financial_audit_logs')->where('event', 'large_discount')->first();
        $this->assertNotNull($log);
        $this->assertEquals(5000, $log->amount);
        $this->assertSame('Staff relative', $log->reason);
        $this->assertEquals($this->cashier->id, $log->user_id);
    }

    public function test_nothing_is_dispensed_before_it_is_paid_and_stock_moves_once()
    {
        [$cache, $line] = $this->visit();
        $serve = ['payment_cache_id' => $cache, 'items' => [$line]];

        $this->as($this->pharmacist)->postJson('/api/patient-payment-cache-items/dispense', $serve)
            ->assertStatus(422)->assertJsonPath('message', fn ($m) => str_contains($m, 'Not paid yet'));
        $this->assertEquals(40, DB::table('items')->where('id', $this->item)->value('balance'));

        $this->as($this->cashier)->postJson('/api/patient-payment-cache-items/make-cash-payment', $serve + ['payment_channel_id' => $this->channel])->assertOk();
        $this->as($this->pharmacist)->postJson('/api/patient-payment-cache-items/dispense', $serve)->assertOk();
        $this->as($this->pharmacist)->postJson('/api/patient-payment-cache-items/dispense', $serve)->assertOk();

        $this->assertEquals(38, DB::table('items')->where('id', $this->item)->value('balance'));
        $this->assertSame(0, DB::table('financial_audit_logs')->count(), 'routine dispensing is not an exception');

        // A served item can no longer be removed from the visit.
        $this->as($this->pharmacist)->deleteJson("/api/patient-payment-cache-items/$line")->assertStatus(422);
    }

    public function test_a_bill_with_money_owed_is_cleared_only_as_a_logged_write_off()
    {
        [$cache, $line] = $this->visit();
        $bill = $this->as($this->cashier)->postJson('/api/patient-payment-cache-items/create-bill', [
            'payment_cache_id' => $cache, 'items' => [$line],
        ])->assertOk()->json('data.id');

        // More than is owed cannot be paid.
        $this->as($this->cashier)->postJson('/api/patient-item-bill-payments', ['bill_id' => $bill, 'channel_id' => $this->channel, 'amount' => 30000])
            ->assertStatus(422);
        $this->as($this->cashier)->postJson('/api/patient-item-bill-payments', ['bill_id' => $bill, 'channel_id' => $this->channel, 'amount' => 15000])
            ->assertOk();

        $clerk = $this->user('Receptionist');
        DB::table('user_privileges')->insert(['user_id' => $clerk->id, 'payment_center' => 1]);
        $this->as($clerk)->patchJson("/api/patient-item-bills/$bill/clear")->assertForbidden();
        $this->as($this->cashier)->patchJson("/api/patient-item-bills/$bill/clear")->assertStatus(422);
        $this->as($this->cashier)->patchJson("/api/patient-item-bills/$bill/clear", ['reason' => 'Patient could not pay; agreed by phone'])->assertOk();

        $this->assertSame('Cleared', DB::table('patient_item_bills')->where('id', $bill)->value('status'));
        $log = DB::table('financial_audit_logs')->where('event', 'write_off')->first();
        $this->assertEquals(5000, $log->amount);
        $this->assertSame('Patient could not pay; agreed by phone', $log->reason);
    }

    public function test_deleting_a_payment_needs_a_reason_and_reopens_the_bill()
    {
        [$cache, $line] = $this->visit();
        $bill = $this->as($this->cashier)->postJson('/api/patient-payment-cache-items/create-bill', [
            'payment_cache_id' => $cache, 'items' => [$line],
        ])->json('data.id');
        $payment = $this->as($this->cashier)->postJson('/api/patient-item-bill-payments', ['bill_id' => $bill, 'channel_id' => $this->channel, 'amount' => 20000])
            ->json('data.id');
        $this->assertSame('Cleared', DB::table('patient_item_bills')->where('id', $bill)->value('status'));

        $other = $this->user('Cashier');
        $this->as($other)->deleteJson("/api/patient-item-bill-payments/$payment?reason=x")->assertForbidden();
        $this->as($this->cashier)->deleteJson("/api/patient-item-bill-payments/$payment")->assertStatus(422);
        $this->as($this->cashier)->deleteJson("/api/patient-item-bill-payments/$payment?reason=Recorded+on+the+wrong+bill")->assertOk();

        $this->assertSame('Pending', DB::table('patient_item_bills')->where('id', $bill)->value('status'));
        $this->assertSame('Recorded on the wrong bill', DB::table('financial_audit_logs')->where('event', 'deleted')->value('reason'));
    }

    public function test_expense_payments_never_exceed_the_expense()
    {
        $category = $this->row('expense_categories', ['clinic_id' => $this->clinic, 'name' => 'Rent']);
        $expense = ['category_id' => $category, 'total_amount' => 100000, 'expense_date' => now()->format('Y-m-d'), 'channel_id' => $this->channel];

        $this->as($this->cashier)->postJson('/api/expenses', $expense + ['paid_amount' => 1000000])->assertStatus(422);
        $id = $this->as($this->cashier)->postJson('/api/expenses', $expense + ['paid_amount' => 60000])->assertOk()->json('data.id');

        $this->as($this->cashier)->postJson('/api/expense-payments', ['expense_id' => $id, 'amount' => 50000, 'channel_id' => $this->channel])->assertStatus(422);
        $this->as($this->cashier)->postJson('/api/expense-payments', ['expense_id' => $id, 'amount' => 40000, 'channel_id' => $this->channel])->assertOk();
        $this->as($this->cashier)->putJson("/api/expenses/$id", ['total_amount' => 50000])->assertStatus(422);
        $this->as($this->receptionist)->postJson('/api/expenses', $expense + ['paid_amount' => 0])->assertForbidden();
    }

    public function test_prices_and_stock_cannot_be_changed_by_just_anyone_and_changes_are_logged()
    {
        $price = DB::table('item_prices')->where('item_id', $this->item)->value('id');

        $this->as($this->receptionist)->putJson("/api/item-prices/$price", ['unit_price' => 1])->assertForbidden();
        $this->as($this->pharmacist)->putJson("/api/items/{$this->item}", ['balance' => 999, 'name' => 'Eye drops 10ml'])->assertOk();
        $this->assertEquals(40, DB::table('items')->where('id', $this->item)->value('balance'));

        $this->as($this->director)->putJson("/api/item-prices/$price", ['unit_price' => 12000, 'reason' => 'New supplier price'])->assertOk();
        $log = DB::table('financial_audit_logs')->where('auditable_type', 'ItemPrice')->first();
        $this->assertSame(['unit_price' => 10000], json_decode($log->old_values, true));
        $this->assertSame('New supplier price', $log->reason);
    }

    public function test_director_reviews_the_exceptions_list()
    {
        [$cache, $line] = $this->visit();
        $this->as($this->cashier)->postJson('/api/patient-payment-cache-items/make-cash-payment', [
            'payment_channel_id' => $this->channel, 'payment_cache_id' => $cache, 'items' => [$line],
            'discount' => 20000, 'discount_reason' => 'Charity case',
        ])->assertOk();

        $this->as($this->cashier)->getJson('/api/director/financial-audit')->assertForbidden();
        $logs = $this->as($this->director)->getJson('/api/director/financial-audit')->assertOk()
            ->assertJsonPath('data.summary.0.event', 'large_discount')
            ->json('data.logs.data');
        $this->assertCount(1, $logs);
        $this->assertSame('Charity case', $logs[0]['reason']);

        $this->as($this->director)->postJson('/api/director/financial-audit/review', ['ids' => [$logs[0]['id']]])->assertOk();
        $this->as($this->director)->getJson('/api/director/financial-audit')->assertJsonCount(0, 'data.logs.data');
    }

    /** A checked-in patient with two eye drops (20,000) waiting for payment. */
    private function visit(): array
    {
        $patient = $this->as($this->receptionist)->postJson('/api/patients', [
            'first_name' => 'Asha', 'last_name' => 'Juma', 'gender' => 'Female', 'phone' => '0711111111',
            'payment_mode_id' => $this->mode,
        ])->assertSuccessful()->json('data.id');

        $this->as($this->receptionist)->postJson('/api/patient-check-ins', [
            'patient_id' => $patient,
            'payment_mode_id' => $this->mode,
            'items' => [['item_id' => $this->item, 'payment_mode_id' => $this->mode, 'quantity' => 2]],
        ])->assertOk();

        $line = DB::table('patient_payment_cache_items')->orderByDesc('id')->first();

        return [(int) $line->payment_cache_id, (int) $line->id];
    }

    private function as(User $user): self
    {
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->app['auth']->shouldUse('web');
        $this->app->forgetScopedInstances();
        $this->withToken($user->createToken('test')->plainTextToken);

        return $this;
    }

    private function user(string $role): User
    {
        static $n = 0;
        $n++;
        $id = $this->row('users', [
            'first_name' => $role, 'last_name' => "Fc$n", 'username' => "fc_user$n", 'role' => $role,
            'password' => Hash::make('secret123'), 'clinic_id' => $this->clinic, 'status' => 'Active',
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
