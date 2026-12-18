<?php

namespace App\Models;

use App\Models\Concerns\BelongsToClinic;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Preference extends Model
{
    use BelongsToClinic, HasFactory;

    public $timestamps = false;

    protected $fillable = ['clinic_id', 'key', 'value'];
}
