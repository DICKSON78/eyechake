<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A record of every sensitive change to money, prices and stock: who, when, what it was,
 * what it became and why. The Director reviews it on the Exceptions page.
 */
return new class extends Migration
{
    public function up()
    {
        if (Schema::hasTable('financial_audit_logs')) {
            return;
        }

        Schema::create('financial_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('clinic_id')->nullable()->index();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->string('event', 40)->index();
            $table->string('auditable_type', 60);
            $table->unsignedBigInteger('auditable_id')->nullable();
            $table->decimal('amount', 15, 2)->nullable();
            $table->json('old_values')->nullable();
            $table->json('new_values')->nullable();
            $table->text('reason')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->unsignedBigInteger('reviewed_by')->nullable();
            $table->timestamp('created_at')->nullable()->index();

            $table->index(['auditable_type', 'auditable_id']);
        });
    }

    public function down()
    {
        Schema::dropIfExists('financial_audit_logs');
    }
};
