<?php

namespace App\Http\Controllers\Marketing;

use App\Http\Controllers\Controller;
use App\Http\Traits\ApiResponse;
use App\Http\Services\MackSmsService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class SmsTestController extends Controller
{
    use ApiResponse;

    /**
     * Test single SMS sending
     */
    public function testSingleSms(Request $request)
    {
        $request->validate([
            'phone' => 'required|string',
            'message' => 'required|string'
        ]);

        $mackSmsService = new MackSmsService();
        
        try {
            $result = $mackSmsService->sendSingleSms(
                $request->phone,
                $request->message
            );

            if ($result) {
                return $this->sendResponse($result, Response::HTTP_OK, 'Single SMS sent successfully.');
            } else {
                return $this->sendResponse(null, Response::HTTP_BAD_REQUEST, 'Failed to send single SMS.');
            }
        } catch (\Exception $e) {
            return $this->sendResponse(null, Response::HTTP_INTERNAL_SERVER_ERROR, 'Error: ' . $e->getMessage());
        }
    }

    /**
     * Test multiple SMS sending
     */
    public function testMultipleSms(Request $request)
    {
        $request->validate([
            'recipients' => 'required|array',
            'recipients.*.phone' => 'required|string',
            'recipients.*.message' => 'required|string'
        ]);

        $mackSmsService = new MackSmsService();
        
        try {
            $result = $mackSmsService->sendMultipleSms($request->recipients);

            if ($result) {
                return $this->sendResponse($result, Response::HTTP_OK, 'Multiple SMS sent successfully.');
            } else {
                return $this->sendResponse(null, Response::HTTP_BAD_REQUEST, 'Failed to send multiple SMS.');
            }
        } catch (\Exception $e) {
            return $this->sendResponse(null, Response::HTTP_INTERNAL_SERVER_ERROR, 'Error: ' . $e->getMessage());
        }
    }

    /**
     * Test phone number formatting
     */
    public function testPhoneFormat(Request $request)
    {
        $request->validate([
            'phone' => 'required|string'
        ]);

        $mackSmsService = new MackSmsService();
        
        // Use reflection to access private method for testing
        $reflection = new \ReflectionClass($mackSmsService);
        $method = $reflection->getMethod('formatPhoneNumber');
        $method->setAccessible(true);
        
        $formattedPhone = $method->invoke($mackSmsService, $request->phone);

        return $this->sendResponse([
            'original' => $request->phone,
            'formatted' => $formattedPhone
        ], Response::HTTP_OK, 'Phone number formatted successfully.');
    }
}
