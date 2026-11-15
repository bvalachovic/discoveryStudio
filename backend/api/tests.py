import json
import os
from unittest.mock import patch

from django.test import SimpleTestCase

from api.views import AVAILABLE_MODELS


class DraftEndpointTests(SimpleTestCase):
    def setUp(self):
        self.payload = {
            'humanApproved': True,
            'model': 'claude-sonnet-4-5',
            'mode': 'interview',
            'question': 'What problem are we addressing?',
            'instruction': 'Describe the problem.',
            'answer': '',
            'answerUnknown': False,
            'targetDate': '2027-03-01',
            'message': '',
            'history': [],
            'context': [],
        }

    def test_requires_human_approval(self):
        self.payload['humanApproved'] = False
        response = self.client.post('/api/draft', data=json.dumps(self.payload), content_type='application/json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('approve', response.json()['error'])

    def test_rejects_unavailable_model(self):
        self.payload['model'] = 'unknown-model'
        with patch.dict(os.environ, {'ANTHROPIC_API_KEY': 'test-key'}):
            response = self.client.post('/api/draft', data=json.dumps(self.payload), content_type='application/json')
        self.assertEqual(response.status_code, 400)

    def test_reports_missing_key_without_calling_claude(self):
        self.payload['history'] = [{'role': 'user', 'content': 'Help me think this through.'}]
        with patch.dict(os.environ, {}, clear=True), patch('api.views.urlopen') as urlopen:
            response = self.client.post('/api/draft', data=json.dumps(self.payload), content_type='application/json')
        self.assertEqual(response.status_code, 503)
        urlopen.assert_not_called()

    def test_forwards_approved_prompt_and_returns_model_response(self):
        self.payload['history'] = [{'role': 'user', 'content': 'Help me think this through.'}]
        response_body = json.dumps({'content': [{'type': 'text', 'text': 'Who experiences the problem most often?'}]}).encode()
        with patch('api.views.urlopen') as mock_urlopen:
            mock_urlopen.return_value.__enter__.return_value.read.return_value = response_body
            with patch.dict(os.environ, {'ANTHROPIC_API_KEY': 'test-key'}):
                response = self.client.post('/api/draft', data=json.dumps(self.payload), content_type='application/json')
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), {
                'text': 'Who experiences the problem most often?',
                'model': 'claude-sonnet-4-5',
            })
            request = mock_urlopen.call_args.args[0]
            self.assertEqual(request.headers['X-api-key'], 'test-key')
            sent_payload = json.loads(request.data)
            self.assertNotIn('2027-03-01', sent_payload['system'])
            self.assertIn('2027-03-01', sent_payload['messages'][0]['content'])

    def test_health_does_not_expose_api_key(self):
        with patch.dict(os.environ, {'ANTHROPIC_API_KEY': 'never-return-this-key'}):
            response = self.client.get('/api/health')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()['configured'])
        self.assertNotIn('never-return-this-key', response.content.decode())
        self.assertEqual(set(response.json()['models']), AVAILABLE_MODELS)

    def test_rejects_malformed_claude_response(self):
        self.payload['history'] = [{'role': 'user', 'content': 'Help me think this through.'}]
        with patch('api.views.urlopen') as mock_urlopen:
            mock_urlopen.return_value.__enter__.return_value.read.return_value = b'[]'
            with patch.dict(os.environ, {'ANTHROPIC_API_KEY': 'test-key'}):
                response = self.client.post('/api/draft', data=json.dumps(self.payload), content_type='application/json')
        self.assertEqual(response.status_code, 502)
        self.assertIn('unexpected format', response.json()['error'])
