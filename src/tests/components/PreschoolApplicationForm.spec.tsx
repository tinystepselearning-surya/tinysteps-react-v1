// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PreschoolApplicationForm from '../../pages/public/schools/PreschoolApplicationForm';

const mocks = vi.hoisted(() => ({
  eligible: true, generation: 0, track: vi.fn(), invoke: vi.fn(),
  callable: vi.fn(),
}));
vi.mock('../../lib/analytics', () => ({
  trackEvent: mocks.track,
  captureAnalyticsInteraction: () => {
    const eligible = mocks.eligible;
    const generation = mocks.generation;
    return () => eligible && mocks.eligible && generation === mocks.generation;
  },
}));
vi.mock('firebase/functions', () => ({ httpsCallable: mocks.callable }));
vi.mock('../../lib/firebaseConfig', () => ({ getRegionalFunctions: () => ({}) }));
const path = '/schools/dundigal/careers/preschool-teacher';
function showForm() {
  render(<MemoryRouter><PreschoolApplicationForm sourcePath={path} /></MemoryRouter>);
}
function fill() {
  fireEvent.change(screen.getByLabelText('Full name'), {target:{value:'Synthetic Applicant'}});
  fireEvent.change(screen.getByLabelText('Mobile number'), {target:{value:'9999999999'}});
}
function submit() { fireEvent.click(screen.getByRole('button', {name:'Submit application'})); }

describe('preschool recruitment measurement', () => {
  beforeEach(() => {
    mocks.eligible = true;
    mocks.generation++;
    mocks.track.mockReset();
    mocks.invoke.mockReset();
    mocks.callable.mockReset();
    mocks.callable.mockReturnValue(mocks.invoke);
  });
  afterEach(cleanup);

  it('measures one start and one confirmed response, with no applicant payload in events', async () => {
    mocks.invoke.mockResolvedValue({data:{ok:true}});
    showForm();
    expect(mocks.track).not.toHaveBeenCalled();
    fill();
    expect(mocks.track.mock.calls).toEqual([['preschool_application_started']]);
    submit();
    await screen.findByText('Thank you! Your application has been received.');
    expect(mocks.invoke).toHaveBeenCalledWith({name:'Synthetic Applicant',phone:'+919999999999',sourcePath:path});
    expect(mocks.track.mock.calls).toEqual([['preschool_application_started'],['preschool_application_confirmed']]);
  });
  it('does not count errors or unconfirmed receipts as conversions', async () => {
    mocks.invoke.mockResolvedValue({data:{ok:false}});
    showForm();
    fill();
    submit();
    await screen.findByRole('alert');
    expect(mocks.track.mock.calls).toEqual([['preschool_application_started']]);
    expect(screen.queryByText('Thank you! Your application has been received.')).toBeNull();
  });
  it('does not require measurement permission to apply or replay a response after regrant', async () => {
    mocks.eligible = false;
    let resolve!: (value:{data:{ok:boolean}}) => void;
    mocks.invoke.mockReturnValue(new Promise(done => {resolve=done;}));
    showForm();
    fill();
    submit();
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(1));
    mocks.eligible = true;
    mocks.generation++;
    await act(async () => resolve({data:{ok:true}}));
    await screen.findByText('Thank you! Your application has been received.');
    expect(mocks.track).not.toHaveBeenCalled();
  });
  it('does not count an asynchronous receipt that crosses a withdrawn or changed permission window', async () => {
    let resolve!: (value:{data:{ok:boolean}}) => void;
    mocks.invoke.mockReturnValue(new Promise(done => {resolve=done;}));
    showForm();
    fill();
    submit();
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(1));
    mocks.generation++;
    await act(async () => resolve({data:{ok:true}}));
    await screen.findByText('Thank you! Your application has been received.');
    expect(mocks.track.mock.calls).toEqual([['preschool_application_started']]);
  });
});
