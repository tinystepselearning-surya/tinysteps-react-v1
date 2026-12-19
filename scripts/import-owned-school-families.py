#!/usr/bin/env python3
"""One-time, create-only school intake upload. No Firebase Auth or enrolment writes."""
import argparse
import datetime
import hashlib
import json
import re
import subprocess
import sys
import urllib.error
import urllib.request
from collections import Counter

PROJECT = 'tinysteps-react-v1'
CENTRE = 'owned-school-c01'
DOCUMENT_ROOT = f'projects/{PROJECT}/databases/(default)/documents'
BASE = 'https://firestore.googleapis.com/v1/' + DOCUMENT_ROOT
PROFILE_KEYS = {'studentName', 'ageYears', 'dateOfBirth', 'father', 'mother', 'unassignedPhones', 'primaryContactRole', 'primaryPhone'}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def phones(value):
    require(isinstance(value, list) and len(value) <= 3 and all(isinstance(p, str) and re.fullmatch(r'\+[1-9][0-9]{7,14}', p) for p in value) and len(set(value)) == len(value), 'Invalid phone list')


def nullable_text(value, maximum):
    require(value is None or isinstance(value, str) and bool(value.strip()) and value == value.strip() and len(value) <= maximum and not re.search(r'[\x00-\x1f\x7f]', value), 'Invalid text')


def fingerprint(record):
    # Hash exact canonical source bytes, never an identity or access credential.
    payload = {k: record[k] for k in ('intakeId', 'classLabel', 'sourceNotes', 'profile')}
    return hashlib.sha256(json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()


def load_records(path):
    with open(path, encoding='utf-8') as source:
        data = json.load(source)
    require(set(data) == {'schemaVersion', 'organisationId', 'records'} and data['schemaVersion'] == 1 and data['organisationId'] == CENTRE, 'Wrong source schema or school')
    records = data['records']
    require(isinstance(records, list) and 1 <= len(records) <= 100, 'Expected 1–100 records')
    seen = set()
    for r in records:
        require(set(r) == {'intakeId', 'classLabel', 'sourceNotes', 'profile', 'sourceFingerprint'}, 'Unexpected record fields')
        require(isinstance(r['intakeId'], str) and re.fullmatch(r'[A-Z0-9][A-Z0-9-]{0,63}', r['intakeId']) and r['intakeId'] not in seen, 'Invalid or duplicate source reference')
        seen.add(r['intakeId'])
        require(isinstance(r['classLabel'], str) and 0 < len(r['classLabel']) <= 100 and isinstance(r['sourceNotes'], str) and len(r['sourceNotes']) <= 2000, 'Invalid source metadata')
        p = r['profile']
        require(isinstance(p, dict) and set(p) == PROFILE_KEYS, 'Unexpected profile fields')
        nullable_text(p['studentName'], 100)
        require(p['studentName'] is not None, 'Student name required')
        age = p['ageYears']
        require(age is None or type(age) is int and 0 <= age <= 25, 'Invalid age')
        dob = p['dateOfBirth']
        if dob is not None:
            require(isinstance(dob, str) and re.fullmatch(r'20\d{2}-\d{2}-\d{2}', dob), 'Invalid birth date')
            require(datetime.date.fromisoformat(dob) <= datetime.datetime.now(datetime.timezone.utc).date(), 'Future birth date')
        for role in ('father', 'mother'):
            c = p[role]
            require(isinstance(c, dict) and set(c) == {'name', 'email', 'phones'}, 'Invalid parent fields')
            nullable_text(c['name'], 100)
            nullable_text(c['email'], 254)
            require(c['email'] is None or c['email'] == c['email'].lower() and re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', c['email']), 'Invalid parent email')
            phones(c['phones'])
        phones(p['unassignedPhones'])
        role, phone = p['primaryContactRole'], p['primaryPhone']
        require(role is None or role in ('father', 'mother') and p[role]['name'], 'Invalid primary contact')
        require(phone is None or role is not None and phone in p[role]['phones'], 'Primary phone must belong to selected contact')
        require(r['sourceFingerprint'] == fingerprint(r), 'Source was edited; regenerate its fingerprint before uploading')
    require(len(json.dumps(data).encode()) < 200000, 'Source is too large')
    return records


def encode(value):
    if value is None:
        return {'nullValue': None}
    if isinstance(value, bool):
        return {'booleanValue': value}
    if isinstance(value, int):
        return {'integerValue': str(value)}
    if isinstance(value, str):
        return {'stringValue': value}
    if isinstance(value, list):
        return {'arrayValue': {'values': [encode(v) for v in value]}}
    if isinstance(value, dict):
        return {'mapValue': {'fields': {k: encode(v) for k, v in value.items()}}}
    raise ValueError('Unsupported Firestore value')


def decode(value):
    if 'nullValue' in value:
        return None
    if 'stringValue' in value:
        return value['stringValue']
    if 'integerValue' in value:
        return int(value['integerValue'])
    if 'booleanValue' in value:
        return value['booleanValue']
    if 'mapValue' in value:
        return {k: decode(v) for k, v in value['mapValue'].get('fields', {}).items()}
    if 'arrayValue' in value:
        return [decode(v) for v in value['arrayValue'].get('values', [])]
    return value  # Audit timestamps are not identity evidence.


class Firestore:
    def __init__(self, token):
        self.token = token

    def request(self, method, path, body=None, missing=False):
        request = urllib.request.Request(BASE + path, data=json.dumps(body).encode() if body is not None else None, headers={'Authorization': 'Bearer ' + self.token, 'Content-Type': 'application/json'}, method=method)
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if missing and error.code == 404:
                return None
            # Do not print tokens, raw API bodies or contact details.
            raise RuntimeError(f'Firestore returned HTTP {error.code}; no retry was made. Check IAM and rerun the preview.') from None

    def read(self, path, transaction=None):
        if transaction:
            result = self.request('POST', ':batchGet', {'documents': [DOCUMENT_ROOT + '/' + path], 'transaction': transaction})
            require(isinstance(result, list) and len(result) == 1, 'Unexpected transactional read response')
            entry = result[0]
            require('found' in entry or 'missing' in entry, 'Incomplete transactional read response')
            doc = entry.get('found')
        else:
            doc = self.request('GET', '/' + path, missing=True)
        return None if doc is None else {k: decode(v) for k, v in doc.get('fields', {}).items()}


def upload(db, records, actor, apply=False):
    transaction = db.request('POST', ':beginTransaction', {'options': {'readWrite': {}}})['transaction'] if apply else None
    try:
        centre = db.read('ownedSchoolCentres/' + CENTRE, transaction)
        org = db.read('organisations/' + CENTRE, transaction)
        legacy = db.read('schools/' + CENTRE, transaction)
        require(centre and centre.get('schemaVersion') == 1 and centre.get('operatingModel') == 'owned' and centre.get('organisationId') == CENTRE and centre.get('centreCode', '').lower() == CENTRE.removeprefix('owned-school-'), 'School centre configuration requires review')
        require(org and org.get('schemaVersion') == 1 and org.get('organisationId') == CENTRE and org.get('type') == 'school' and org.get('status') == 'active' and legacy is None, 'School identity requires review')
        writes, skipped = [], 0
        for r in records:
            path = f'ownedSchoolCentres/{CENTRE}/familyIntakes/' + r['intakeId']
            old = db.read(path, transaction)
            if old is not None:
                require(old.get('schemaVersion') == 1 and old.get('organisationId') == CENTRE and old.get('intakeId') == r['intakeId'] and old.get('sourceFingerprint') == r['sourceFingerprint'], 'Existing source reference conflicts; stop and review it')
                skipped += 1
                continue  # Preserve all edits, login grants and revisions on reruns.
            fields = dict(r, schemaVersion=1, organisationId=CENTRE, revision=0, linkedParents={'father': None, 'mother': None}, createdBy='migration:' + actor, updatedBy='migration:' + actor)
            writes.append({'update': {'name': DOCUMENT_ROOT + '/' + path, 'fields': {k: encode(v) for k, v in fields.items()}}, 'currentDocument': {'exists': False}, 'updateTransforms': [{'fieldPath': key, 'setToServerValue': 'REQUEST_TIME'} for key in ('createdAt', 'updatedAt')]})
        if apply and writes:
            db.request('POST', ':commit', {'transaction': transaction, 'writes': writes})
            transaction = None
        return {'create': len(writes), 'preserve_existing': skipped, 'applied': apply and bool(writes)}
    finally:
        if transaction:
            try:
                db.request('POST', ':rollback', {'transaction': transaction})
            except Exception:
                pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('data', help='Reviewed private family intake JSON')
    parser.add_argument('--check', action='store_true', help='Read production and preview create/preserve counts')
    parser.add_argument('--apply', action='store_true', help='Atomically create missing intake records only')
    parser.add_argument('--project', choices=[PROJECT], help='Required for remote reads and upload')
    args = parser.parse_args()
    records = load_records(args.data)
    print(json.dumps({'students': len(records), 'classes': dict(Counter(r['classLabel'] for r in records)), 'missing_age_or_dob': sum(r['profile']['ageYears'] is None and r['profile']['dateOfBirth'] is None for r in records), 'missing_primary_contact': sum(r['profile']['primaryContactRole'] is None for r in records)}, indent=2))
    if not args.check and not args.apply:
        print('Local preview only. No cloud connection or writes. Accounts and enrolments are not created.')
        return
    require(args.project == PROJECT, 'Specify the exact --project for cloud operations')
    token = subprocess.check_output(['gcloud', 'auth', 'print-access-token'], text=True).strip()
    actor = subprocess.check_output(['gcloud', 'config', 'get-value', 'account'], text=True).strip()
    require(token and actor and actor != '(unset)', 'Sign in with gcloud first')
    print(json.dumps(upload(Firestore(token), records, actor, args.apply), indent=2))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(f'Stopped: {error}', file=sys.stderr)
        sys.exit(1)
