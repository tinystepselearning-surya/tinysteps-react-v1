import React from 'react';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {beforeEach,describe,expect,it,vi} from 'vitest';
const {create}=vi.hoisted(()=>({create:vi.fn()}));
vi.mock('../../services/ownedSchoolService',()=>({createReviewedSchoolParent:create}));
import OwnedSchoolParentOnboarding from '../../pages/school/OwnedSchoolParentOnboarding';
function mount(){
 const onCreated=vi.fn(),onClose=vi.fn();
 render(<OwnedSchoolParentOnboarding email="parent@example.test" initialName="Synthetic Parent" onCreated={onCreated} onClose={onClose}/>);
 return {onCreated,onClose};
}
function submit(){
 fireEvent.click(screen.getByRole('checkbox'));
 fireEvent.click(screen.getByRole('button',{name:'Create parent account'}));
}
describe('School parent onboarding UI',()=>{
 beforeEach(()=>{create.mockReset();});
 it('locks the reviewed email, pre-fills name and never asks for a password',async()=>{
  create.mockResolvedValue({email:'parent@example.test',resetLink:'https://example.test/synthetic-reset'});
  const {onCreated}=mount();
  expect(screen.getByLabelText('Reviewed email')).toHaveAttribute('readonly');
  expect(screen.getByLabelText('Parent full name')).toHaveValue('Synthetic Parent');
  expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
  submit();
  expect(await screen.findByLabelText('Private password setup link')).toHaveValue('https://example.test/synthetic-reset');
  expect(onCreated).toHaveBeenCalledTimes(1);
  expect(create).toHaveBeenCalledExactlyOnceWith({email:'parent@example.test',displayName:'Synthetic Parent'});
 });
 it('blocks duplicate retry until central records have been reviewed again',async()=>{
  create.mockImplementation(async()=>{throw Object.assign(new Error('duplicate'),{code:'already-exists'});});
  const {onCreated}=mount();submit();
  await waitFor(()=>expect(screen.getByText(/An account or phone number already exists/)).toBeInTheDocument());
  expect(screen.getByRole('button',{name:'Create parent account'})).toBeDisabled();
  expect(onCreated).not.toHaveBeenCalled();
  expect(create).toHaveBeenCalledTimes(1);
 });
});
