<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Two report tables never got their full structure on the live database, although their
 * migrations are recorded as run: employee_reports has no report columns, and
 * department_performance_reports does not exist.
 */
return new class extends Migration
{
    public function up(): void
    {
        $columns = [
            'report_type' => fn (Blueprint $t) => $t->enum('report_type', ['Daily', 'Weekly', 'Monthly'])->default('Daily'),
            'report_date' => fn (Blueprint $t) => $t->date('report_date')->nullable(),
            'end_date' => fn (Blueprint $t) => $t->date('end_date')->nullable(),
            // The monthly report pages store the whole form here as JSON.
            'activities_completed' => fn (Blueprint $t) => $t->mediumText('activities_completed')->nullable(),
            'achievements' => fn (Blueprint $t) => $t->text('achievements')->nullable(),
            'challenges_faced' => fn (Blueprint $t) => $t->text('challenges_faced')->nullable(),
            'tasks_pending' => fn (Blueprint $t) => $t->text('tasks_pending')->nullable(),
            'next_period_plans' => fn (Blueprint $t) => $t->text('next_period_plans')->nullable(),
            'additional_notes' => fn (Blueprint $t) => $t->text('additional_notes')->nullable(),
            'status' => fn (Blueprint $t) => $t->enum('status', ['Draft', 'Submitted', 'Approved', 'Rejected'])->default('Draft')->index(),
            'submitted_by' => fn (Blueprint $t) => $t->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete(),
            'submitted_at' => fn (Blueprint $t) => $t->timestamp('submitted_at')->nullable(),
            'approved_by' => fn (Blueprint $t) => $t->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete(),
            'approved_at' => fn (Blueprint $t) => $t->timestamp('approved_at')->nullable(),
            'rejected_by' => fn (Blueprint $t) => $t->foreignId('rejected_by')->nullable()->constrained('users')->nullOnDelete(),
            'rejected_at' => fn (Blueprint $t) => $t->timestamp('rejected_at')->nullable(),
            'rejection_reason' => fn (Blueprint $t) => $t->text('rejection_reason')->nullable(),
            'manager_comments' => fn (Blueprint $t) => $t->text('manager_comments')->nullable(),
            'created_by' => fn (Blueprint $t) => $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete(),
            'updated_by' => fn (Blueprint $t) => $t->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete(),
        ];

        $missing = array_diff_key($columns, array_flip(Schema::getColumnListing('employee_reports')));

        if ($missing) {
            Schema::table('employee_reports', function (Blueprint $table) use ($missing) {
                foreach ($missing as $add) {
                    $add($table);
                }
                if (isset($missing['report_date'])) {
                    $table->index(['employee_id', 'report_type', 'report_date'], 'employee_reports_employee_type_date');
                }
            });
        }

        if (!Schema::hasTable('department_performance_reports')) {
            Schema::create('department_performance_reports', function (Blueprint $table) {
                $table->id();
                $table->string('department', 50);
                $table->string('report_name', 100);
                $table->date('report_date');
                $table->json('kpi_data');
                $table->text('summary')->nullable();
                $table->text('recommendations')->nullable();
                $table->enum('status', ['Active', 'Archived'])->default('Active');
                $table->foreignId('clinic_id')->nullable()->constrained('clinics')->onDelete('cascade');
                $table->foreignId('created_by')->constrained('users')->onDelete('cascade');
                $table->timestamps();
                $table->index(['department', 'report_date', 'clinic_id'], 'dept_perf_reports_dept_date_clinic');
                $table->index(['status', 'report_date'], 'dept_perf_reports_status_date');
            });
        }
    }

    public function down(): void
    {
        // Nothing is removed: the tables belong to earlier migrations, and dropping the
        // columns would delete the reports that employees have written.
    }
};
