import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:psgmx_mobile/services/trusted_api_response.dart';

void main() {
  test('decodes valid JSON objects', () {
    final response = http.Response(
      '{"ok":true}',
      200,
      headers: {'content-type': 'application/json'},
    );
    expect(decodeTrustedJson(response)['ok'], isTrue);
  });

  test('never exposes an HTML page as a parser error', () {
    final response = http.Response(
      '<!DOCTYPE html><html><body>app</body></html>',
      200,
      headers: {'content-type': 'text/html'},
    );
    expect(
      () => decodeTrustedJson(response),
      throwsA(
        isA<TrustedApiException>().having(
          (error) => error.message,
          'message',
          isNot(contains('FormatException')),
        ),
      ),
    );
  });

  TrustedApiException failure(int status, String body) {
    try {
      decodeTrustedJson(http.Response(body, status),
          fallbackMessage: 'Fallback');
    } on TrustedApiException catch (error) {
      return error;
    }
    throw StateError('The response was accepted.');
  }

  test('passes on why a service is unavailable', () {
    final error = failure(503, '{"error":"The assistant is not set up yet."}');
    expect(error.message, 'The assistant is not set up yet.');
    expect(error.isServerAnswer, isTrue);
  });

  test('a proxy error is not taken for an answer of the web app', () {
    final error = failure(503, 'upstream connect error');
    expect(error.message, 'Fallback');
    expect(error.isServerAnswer, isFalse);
  });

  test('says what is missing on a 404 and hides internals on a 500', () {
    expect(failure(404, '{"error":"This question is gone."}').message,
        'This question is gone.');
    expect(failure(500, '{"error":"relation x does not exist"}').message,
        isNot(contains('relation')));
  });
}
