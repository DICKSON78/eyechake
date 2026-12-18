<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Every clinic has its own MACKSMS account: its own sender name, balance and campaigns. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clinics', function (Blueprint $table) {
            $table->string('macksms_sender_id')->nullable();
            $table->text('macksms_api_key')->nullable();
            $table->text('macksms_secret_key')->nullable();
        });

        // The account in .env belongs to the clinic that was using it: the first one.
        $account = config('services.macksms');

        if (!empty($account['api_key']) && !empty($account['secret_key'])) {
            DB::table('clinics')->where('id', DB::table('clinics')->min('id'))->update([
                'macksms_sender_id' => $account['sender_id'],
                'macksms_api_key' => Crypt::encryptString($account['api_key']),
                'macksms_secret_key' => Crypt::encryptString($account['secret_key']),
            ]);
        }
    }

    public function down(): void
    {
        Schema::table('clinics', function (Blueprint $table) {
            $table->dropColumn(['macksms_sender_id', 'macksms_api_key', 'macksms_secret_key']);
        });
    }
};
