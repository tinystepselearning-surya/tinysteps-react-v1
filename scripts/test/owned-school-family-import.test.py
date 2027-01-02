import copy
import importlib.util
import json
import pathlib
import tempfile
import unittest

spec=importlib.util.spec_from_file_location('uploader',pathlib.Path(__file__).parents[1]/'import-owned-school-families.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)

def record():
    r={'intakeId':'TEST-001','classLabel':'Nursery','sourceNotes':'Synthetic only','profile':{'studentName':'Synthetic child','ageYears':None,'dateOfBirth':None,'father':{'name':'Father','email':None,'phones':['+919000000001']},'mother':{'name':'Mother','email':None,'phones':[]},'unassignedPhones':[],'primaryContactRole':None,'primaryPhone':None}}
    r['sourceFingerprint']=module.fingerprint(r)
    return r

class FakeFirestore:
    def __init__(self,old=None,conflict=False):self.calls=[];self.old=old;self.conflict=conflict
    def read(self,path,transaction):
        if '/familyIntakes/' in path:return self.old
        if path.startswith('ownedSchoolCentres/'):return {'schemaVersion':1,'organisationId':module.CENTRE,'operatingModel':'owned','centreCode':'C01'}
        if path.startswith('organisations/'):return {'schemaVersion':1,'organisationId':module.CENTRE,'type':'school','status':'active'}
        return None
    def request(self,method,path,body):
        self.calls.append((path,copy.deepcopy(body)))
        if path==':beginTransaction':return {'transaction':'synthetic'}
        if path==':commit' and self.conflict:raise RuntimeError('Concurrent write')
        return {}

class ImportTests(unittest.TestCase):
    def test_create_only_atomic_transaction(self):
        db=FakeFirestore();result=module.upload(db,[record()],'synthetic@example.test',True)
        self.assertTrue(result['applied'])
        commit=db.calls[1][1];self.assertEqual(commit['transaction'],'synthetic')
        write=commit['writes'][0];self.assertEqual(write['currentDocument'],{'exists':False})
        data={k:module.decode(v) for k,v in write['update']['fields'].items()}
        self.assertEqual(data['linkedParents'],{'father':None,'mother':None});self.assertEqual(data['revision'],0)
        self.assertNotIn('/users/',write['update']['name'])
    def test_repeat_preserves_parent_edits(self):
        r=record();old=dict(r,schemaVersion=1,organisationId=module.CENTRE,revision=5)
        old['profile']=dict(old['profile'],ageYears=4)
        db=FakeFirestore(old);result=module.upload(db,[r],'actor',True)
        self.assertEqual(result['preserve_existing'],1);self.assertFalse(any(p==':commit' for p,_ in db.calls))
    def test_different_source_same_ref_fails_and_rolls_back(self):
        old=dict(record(),schemaVersion=1,organisationId=module.CENTRE,sourceFingerprint='changed')
        db=FakeFirestore(old)
        with self.assertRaises(ValueError):module.upload(db,[record()],'actor',True)
        self.assertEqual(db.calls[-1][0],':rollback')
    def test_failed_commit_does_not_retry(self):
        db=FakeFirestore(conflict=True)
        with self.assertRaises(RuntimeError):module.upload(db,[record()],'actor',True)
        self.assertEqual(sum(p==':commit' for p,_ in db.calls),1)
    def test_preview_never_starts_write_transaction(self):
        db=FakeFirestore();module.upload(db,[record()],'actor',False);self.assertEqual(db.calls,[])
    def test_source_validation_and_duplicate_reference(self):
        with tempfile.TemporaryDirectory() as root:
            p=pathlib.Path(root)/'source.json';r=record()
            def write(rows):p.write_text(json.dumps({'schemaVersion':1,'organisationId':module.CENTRE,'records':rows}))
            write([r]);self.assertEqual(len(module.load_records(p)),1)
            write([r,r])
            with self.assertRaises(ValueError):module.load_records(p)
            r['profile']['studentName']='Changed without fingerprint';write([r])
            with self.assertRaises(ValueError):module.load_records(p)

if __name__=='__main__':unittest.main()
