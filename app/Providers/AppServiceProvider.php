<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use App\Observers\DepartmentPerformanceReportObserver;
use App\Observers\PatientItemPaymentObserver;
use App\Observers\PatientCheckInObserver;
use App\Models\DepartmentPerformanceReport;
use App\Models\PatientItemPayment;
use App\Models\PatientCheckIn;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     *
     * @return void
     */
    public function register()
    {
        $this->app->scoped(\App\Support\ClinicContext::class);
        $this->app->extend('validation.presence', fn ($verifier, $app) => new \App\Support\ClinicPresenceVerifier($app['db']));
    }

    /**
     * Bootstrap any application services.
     *
     * @return void
     */
    public function boot()
    {
        if ($this->app->environment('production')) {
            \Illuminate\Support\Facades\URL::forceScheme('https');
        }

        // Register Department Performance observers
        DepartmentPerformanceReport::observe(DepartmentPerformanceReportObserver::class);
        PatientItemPayment::observe(PatientItemPaymentObserver::class);
        PatientCheckIn::observe(PatientCheckInObserver::class);

        // Keep the shared sidebar counts fresh whenever a patient moves.
        \App\Support\NotificationCounts::watch();
    }
}
