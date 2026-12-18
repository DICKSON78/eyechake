<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    use CreatesApplication;

    private static bool $databaseReady = false;

    /** Runs before DatabaseTransactions opens its transaction. */
    protected function setUpTraits()
    {
        $this->prepareDatabase();

        return parent::setUpTraits();
    }

    private function prepareDatabase(): void
    {
        if (!str_ends_with(DB::getDatabaseName(), '_test')) {
            throw new RuntimeException('Tests may only use a database whose name ends with "_test".');
        }

        if (self::$databaseReady) {
            return;
        }

        // The old migrations cannot build a database from nothing, so start from a
        // structure-only dump and let newer migrations run on top of it.
        if (!Schema::hasTable('clinics')) {
            Schema::dropAllTables();
            DB::unprepared(file_get_contents(__DIR__ . '/schema.sql'));
            DB::reconnect();
        }

        $this->artisan('migrate', ['--force' => true]);
        self::$databaseReady = true;
    }
}
