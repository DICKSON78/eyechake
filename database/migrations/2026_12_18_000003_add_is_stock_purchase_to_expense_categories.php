<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Stock bought to be sold again (medicines, lenses, frames) is money spent, but not a running
 * cost: counting a large purchase as an expense of one day made a branch look loss-making.
 * Categories marked here are shown as "Stock Purchases", apart from expenses and net profit.
 */
return new class extends Migration
{
    public function up()
    {
        Schema::table('expense_categories', function (Blueprint $table) {
            $table->boolean('is_stock_purchase')->default(false)->after('description');
        });

        DB::table('expense_categories')
            ->whereIn(DB::raw('LOWER(TRIM(name))'), ['pharmacy', 'lens', 'lenses', 'frames'])
            ->update(['is_stock_purchase' => true]);
    }

    public function down()
    {
        Schema::table('expense_categories', function (Blueprint $table) {
            $table->dropColumn('is_stock_purchase');
        });
    }
};
