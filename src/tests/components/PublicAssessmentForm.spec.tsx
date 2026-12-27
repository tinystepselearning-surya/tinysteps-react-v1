import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import PublicAssessmentForm from '../../components/forms/PublicAssessmentForm';
import { PUBLIC_MAIN_CONCERN_OPTIONS } from '../../lib/publicLeadForm';

const trackingMocks = vi.hoisted(() => ({
  trackDemoBookingComplete: vi.fn(),
  trackDemoRequestReceived: vi.fn(),
  trackLeadFormView: vi.fn(),
  trackGenerateLead: vi.fn(),
  trackLeadFormError: vi.fn(),
  trackLeadFormStart: vi.fn(),
  trackLeadFormSubmit: vi.fn(),
  trackWhatsappClick: vi.fn(),
}));

vi.mock('../../lib/conversionTracking', () => trackingMocks);
const consentMocks = vi.hoisted(() => ({
  preference: 'granted' as 'granted' | 'denied' | 'undecided',
  generation: 0,
  listeners: new Set<() => void>(),
}));
vi.mock('../../lib/analytics', () => ({
  getAnalyticsPreference: () => consentMocks.preference,
  canCollectPublicAnalytics: () => consentMocks.preference === 'granted',
  subscribeAnalyticsPreference: (listener: () => void) => {
    consentMocks.listeners.add(listener);
    return () => { consentMocks.listeners.delete(listener); };
  },
  captureAnalyticsInteraction: () => {
    const allowed = consentMocks.preference === 'granted';
    const generation = consentMocks.generation;
    return () => allowed && consentMocks.generation === generation && consentMocks.preference === 'granted';
  },
}));
function chooseAnalytics(preference: typeof consentMocks.preference) {
  act(() => {
    if (consentMocks.preference !== preference) consentMocks.generation += 1;
    consentMocks.preference = preference;
    for (const listener of consentMocks.listeners) listener();
  });
}
const firestoreMocks = vi.hoisted(() => ({
  collection: vi.fn(() => 'leads-collection'),
  doc: vi.fn(() => ({ id: 'lead-123' })),
  setDoc: vi.fn(),
  serverTimestamp: vi.fn(() => 'server-timestamp'),
}));
const functionsMocks = vi.hoisted(() => ({
  enrichPublicLeadAttribution: vi.fn(),
  httpsCallable: vi.fn(),
}));

vi.mock('firebase/firestore', () => firestoreMocks);
vi.mock('firebase/functions', () => ({
  httpsCallable: functionsMocks.httpsCallable,
}));
vi.mock('../../lib/firebaseConfig', () => ({
  db: {},
  functions: {},
}));

function fillValidForm(selectContact = true) {
  fireEvent.change(screen.getByLabelText(/parent name/i), { target: { value: 'Priya' } });
  fireEvent.change(screen.getByLabelText(/child name/i), { target: { value: 'Aarav' } });
  fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: '+919999999999' } });
  fireEvent.change(screen.getByLabelText(/child age/i), { target: { value: '7' } });
  fireEvent.change(screen.getByLabelText(/choose the area where your child needs support/i), {
    target: { value: 'Blending sounds to read words' },
  });
  if (selectContact) fireEvent.click(screen.getByRole('button', { name: 'Either is fine' }));
}

describe('PublicAssessmentForm analytics', () => {
  const popupLocationReplace = vi.fn();
  const popupWindow: {
    closed: boolean;
    opener: Window | null;
    location: {
      replace: typeof popupLocationReplace;
    };
  } = {
    closed: false,
    opener: window,
    location: {
      replace: popupLocationReplace,
    },
  };
  const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const locationAssignMock = vi.fn();

  beforeEach(() => {
    consentMocks.preference = 'granted';
    consentMocks.generation += 1;
    Object.values(trackingMocks).forEach((mock) => mock.mockReset());
    Object.values(firestoreMocks).forEach((mock) => mock.mockReset());
    Object.values(functionsMocks).forEach((mock) => mock.mockReset());
    popupLocationReplace.mockReset();
    window.sessionStorage.clear();
    locationAssignMock.mockReset();
    anchorClick.mockClear();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: {
        ...window.location,
        assign: locationAssignMock,
      },
    });
    vi.stubGlobal('open', vi.fn(() => popupWindow));
    firestoreMocks.collection.mockReturnValue('leads-collection');
    firestoreMocks.serverTimestamp.mockReturnValue('server-timestamp');
    functionsMocks.enrichPublicLeadAttribution.mockResolvedValue({ data: { ok: true } });
    functionsMocks.httpsCallable.mockReturnValue(functionsMocks.enrichPublicLeadAttribution);
    popupWindow.closed = false;
    popupWindow.opener = window;
  });

  it('measures the current form on grant and only actual interactions as starts', () => {
    consentMocks.preference = 'undecided';
    render(<PublicAssessmentForm />);
    const field = screen.getByLabelText(/parent name/i);
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: 'Synthetic' } });
    expect(trackingMocks.trackLeadFormView).not.toHaveBeenCalled();
    expect(trackingMocks.trackLeadFormStart).not.toHaveBeenCalled();
    chooseAnalytics('granted');
    expect(trackingMocks.trackLeadFormView).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackLeadFormStart).not.toHaveBeenCalled();
    fireEvent.focus(field);
    expect(trackingMocks.trackLeadFormStart).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: 'Synthetic Parent' } });
    fireEvent.change(field, { target: { value: 'Synthetic Parent Again' } });
    expect(trackingMocks.trackLeadFormStart).toHaveBeenCalledTimes(1);
    chooseAnalytics('denied');
    fireEvent.change(field, { target: { value: 'Synthetic Other' } });
    expect(trackingMocks.trackLeadFormStart).toHaveBeenCalledTimes(1);
    chooseAnalytics('granted');
    expect(trackingMocks.trackLeadFormView).toHaveBeenCalledTimes(2);
    expect(trackingMocks.trackLeadFormStart).toHaveBeenCalledTimes(1);
  });

  it('persists a callback enquiry without analytics and does not backfill its async outcome after grant', async () => {
    consentMocks.preference = 'denied';
    const onSuccess = vi.fn();
    const onMeasuredSuccess = vi.fn();
    const onMeasuredStart = vi.fn();
    let finishSave!: () => void;
    firestoreMocks.setDoc.mockImplementation(() => new Promise<void>(resolve => { finishSave = resolve; }));
    render(<PublicAssessmentForm onSuccess={onSuccess} onMeasuredStart={onMeasuredStart} onMeasuredSuccess={onMeasuredSuccess} />);
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Call me' }));
    fireEvent.submit(screen.getByRole('button', { name: 'Request a Phone Callback' }));
    await waitFor(() => expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1));
    chooseAnalytics('granted');
    await act(async () => { finishSave(); });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/phone callback/i));
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onMeasuredStart).not.toHaveBeenCalled();
    expect(onMeasuredSuccess).not.toHaveBeenCalled();
    expect(trackingMocks.trackLeadFormSubmit).not.toHaveBeenCalled();
    expect(trackingMocks.trackGenerateLead).not.toHaveBeenCalled();
    expect(trackingMocks.trackDemoRequestReceived).not.toHaveBeenCalled();
    expect(trackingMocks.trackWhatsappClick).not.toHaveBeenCalled();
    expect(globalThis.open).not.toHaveBeenCalled();
  });

  it('reports blog start and persisted success through optional consent-scoped hooks without changing business success', async () => {
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    const onSuccess = vi.fn();
    const onMeasuredStart = vi.fn();
    const onMeasuredSuccess = vi.fn();
    render(<PublicAssessmentForm onSuccess={onSuccess} onMeasuredStart={onMeasuredStart} onMeasuredSuccess={onMeasuredSuccess} />);
    fireEvent.focus(screen.getByLabelText(/parent name/i));
    expect(onMeasuredStart).not.toHaveBeenCalled();
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Call me' }));
    expect(onMeasuredStart).toHaveBeenCalledTimes(1);
    fireEvent.submit(screen.getByRole('button', { name: 'Request a Phone Callback' }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(onMeasuredSuccess).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackGenerateLead).toHaveBeenCalledTimes(1);
  });

  it('tracks a single form_error event when validation fails', () => {
    render(<PublicAssessmentForm />);

    fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));

    expect(trackingMocks.trackLeadFormError).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackLeadFormSubmit).not.toHaveBeenCalled();
    expect(trackingMocks.trackGenerateLead).not.toHaveBeenCalled();
  });

  it('requires mainConcern before submission', () => {
    render(<PublicAssessmentForm />);

    fireEvent.change(screen.getByLabelText(/parent name/i), { target: { value: 'Priya' } });
    fireEvent.change(screen.getByLabelText(/child name/i), { target: { value: 'Aarav' } });
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: '+919999999999' } });
    fireEvent.change(screen.getByLabelText(/child age/i), { target: { value: '7' } });

    fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));

    expect(screen.getByText(/please select the support area/i)).toBeInTheDocument();
    expect(trackingMocks.trackLeadFormSubmit).not.toHaveBeenCalled();
  });

  it('rejects malformed phone numbers before any lead save or WhatsApp navigation', () => {
    render(<PublicAssessmentForm />);
    fillValidForm();
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: 'not-a-number' } });
    fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));
    expect(screen.getByText(/enter a valid mobile number/i)).toBeInTheDocument();
    expect(firestoreMocks.setDoc).not.toHaveBeenCalled();
    expect(globalThis.open).not.toHaveBeenCalled();
    expect(trackingMocks.trackGenerateLead).not.toHaveBeenCalled();
  });

  it('requires a parent-selected enquiry contact method, not a preselected marketing opt-in', () => {
    render(<PublicAssessmentForm />);
    fillValidForm(false);
    expect(screen.getByRole('button', { name: 'Call me' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Reply on WhatsApp' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Either is fine' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));
    expect(screen.getByText(/please choose how tiny steps may reply/i)).toBeInTheDocument();
    expect(firestoreMocks.setDoc).not.toHaveBeenCalled();
    expect(globalThis.open).not.toHaveBeenCalled();
  });

  it('saves phone callback requests without opening WhatsApp or counting a WhatsApp click', async () => {
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    render(<PublicAssessmentForm />);
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Call me' }));
    expect(screen.getByRole('button', { name: 'Call me' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.submit(screen.getByRole('button', { name: 'Request a Phone Callback' }));
    await waitFor(() => expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1));
    expect(firestoreMocks.setDoc.mock.calls[0]?.[1]).toMatchObject({
      contactPreference: 'phone',
      contactPermission: true,
      programInterest: 'Phonics',
    });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/phone callback/i));
    expect(globalThis.open).not.toHaveBeenCalled();
    expect(popupLocationReplace).not.toHaveBeenCalled();
    expect(locationAssignMock).not.toHaveBeenCalled();
    expect(trackingMocks.trackWhatsappClick).not.toHaveBeenCalled();
    expect(trackingMocks.trackDemoRequestReceived).toHaveBeenCalledWith(expect.objectContaining({
      request_type: 'callback_assessment_request',
    }));
    expect(screen.getByRole('link', { name: 'Call Tiny Steps' })).toHaveAttribute('href', 'tel:+919618398383');
  });

  it('keeps normal WhatsApp handoff for a parent who explicitly prefers WhatsApp', async () => {
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    render(<PublicAssessmentForm />);
    fillValidForm();
    fireEvent.click(screen.getByRole('button', { name: 'Reply on WhatsApp' }));
    fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));
    await waitFor(() => expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1));
    expect(firestoreMocks.setDoc.mock.calls[0]?.[1]).toMatchObject({
      contactPreference: 'whatsapp', contactPermission: true,
    });
    expect(popupLocationReplace).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackWhatsappClick).toHaveBeenCalledTimes(1);
  });

  it('renders only the required support-area dropdown with the exact options', () => {
    render(<PublicAssessmentForm />);

    expect(screen.queryByRole('radio', { name: /phonics|reading|grammar|speaking/i })).toBeNull();
    expect(screen.queryByLabelText(/optional details/i)).toBeNull();

    const supportArea = screen.getByLabelText(/choose the area where your child needs support/i);
    expect(supportArea).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Choose a learning need' })).toBeInTheDocument();

    PUBLIC_MAIN_CONCERN_OPTIONS.forEach((option) => {
      expect(screen.getByRole('option', { name: option })).toBeInTheDocument();
    });
  });

  it('offers 13 or older while retaining exact ages up to 12', async () => {
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    render(<PublicAssessmentForm />);
    const select = screen.getByLabelText('Child Age');
    expect(screen.getByRole('option', { name: '12' })).toHaveAttribute('value', '12');
    expect(screen.getByRole('option', { name: '13 or older' })).toHaveAttribute('value', '13+');
    expect(screen.queryByRole('option', { name: '12+' })).not.toBeInTheDocument();

    fillValidForm();
    fireEvent.change(select, { target: { value: '13+' } });
    fireEvent.click(screen.getByRole('button', { name: 'Call me' }));
    fireEvent.submit(screen.getByRole('button', { name: 'Request a Phone Callback' }));
    await waitFor(() => expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1));
    expect(firestoreMocks.setDoc.mock.calls[0][1]).toMatchObject({
      childAge: null,
      childAgeBand: '13+',
      contactPreference: 'phone',
    });
    expect(globalThis.open).not.toHaveBeenCalled();
  });

  it('renders responsive class-format choices and updates conversion intent', async () => {
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    render(<PublicAssessmentForm />);
    const optionGroup = screen.getByRole('group', { name: /choose a class format/i });
    expect(optionGroup).toHaveClass('grid-cols-2', 'sm:grid-cols-3');
    expect(optionGroup.querySelectorAll('button')).toHaveLength(3);
    const privateButton = screen.getByRole('button', { name: 'One-to-One Classes' });
    const groupButton = screen.getByRole('button', { name: 'Group Classes' });
    const undecidedButton = screen.getByRole('button', { name: 'Help Me Choose' });
    expect(privateButton).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(groupButton);
    expect(groupButton).toHaveAttribute('aria-pressed', 'true');
    expect(privateButton).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Send Group-Class Enquiry' })).toBeInTheDocument();

    fillValidForm();
    fireEvent.submit(screen.getByRole('button', { name: /register group interest on whatsapp/i }));
    await waitFor(() => expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1));
    expect(firestoreMocks.setDoc.mock.calls[0][1]).toMatchObject({ classFormatPreference: 'small_group' });
    expect(trackingMocks.trackDemoBookingComplete).not.toHaveBeenCalled();
    expect(trackingMocks.trackDemoRequestReceived).not.toHaveBeenCalled();

    fireEvent.click(undecidedButton);
    expect(undecidedButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /request class-format guidance on whatsapp/i })).toBeInTheDocument();
  });

  it('keeps the mobile selections readable and describes the chosen learning need in full', () => {
    render(<PublicAssessmentForm />);

    expect(screen.getByText('Parent name *')).toBeInTheDocument();
    expect(screen.getByText('Where does your child need help? *')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request Free 35-Minute Demo' })).toBeInTheDocument();
    const contactGroup = screen.getByRole('group', { name: 'Choose your contact preference' });
    expect(contactGroup).toHaveClass('grid-cols-2', 'sm:grid-cols-3');
    expect(screen.getByRole('button', { name: 'Either is fine' })).toHaveClass('col-span-2', 'sm:col-span-1');
    expect(screen.getByRole('button', { name: 'Help Me Choose' })).toHaveClass('col-span-2', 'sm:col-span-1');

    fireEvent.change(screen.getByLabelText(/choose the area where your child needs support/i), {
      target: { value: 'Starting to read words after learning ABC/sounds' },
    });
    expect(screen.getByText('Selected: Starting to read words after learning ABC/sounds')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Call me' }));
    expect(screen.getByRole('button', { name: 'Request a Phone Callback' })).toBeInTheDocument();
    expect(screen.getByText(/WhatsApp is not required/i)).toBeInTheDocument();
  });

  it('keeps phone and age together and gives the learning-needs select a full row', () => {
    render(<PublicAssessmentForm />);

    const phone = screen.getByLabelText(/mobile number/i);
    const age = screen.getByLabelText(/child age/i);
    const support = screen.getByLabelText(/choose the area where your child needs support/i);
    const phoneRow = phone.closest('.grid');

    expect(phoneRow).toHaveClass('sm:grid-cols-2');
    expect(phoneRow).toContainElement(age);
    expect(phoneRow).not.toContainElement(support);
    expect(screen.getByRole('option', { name: 'Select age' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /book your free assessment/i })).toBeInTheDocument();
    expect(screen.getByText(/WhatsApp is optional; this does not subscribe you to marketing/i)).toBeInTheDocument();
  });

  it('preselects group programme and saves a group-interest enquiry without a demo claim', async () => {
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    render(
      <PublicAssessmentForm
        preferredFormat="small_group"
        preferredMainConcern="Blending sounds to read words"
        submitLabel="Register Group Interest on WhatsApp"
        submitAriaLabel="Register Group Interest on WhatsApp"
      />,
    );
    expect(screen.getByRole('button', { name: 'Group Classes' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'One-to-One Classes' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Help Me Choose' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText(/choose the area where your child needs support/i)).toHaveValue('Blending sounds to read words');
    fillValidForm();
    fireEvent.submit(screen.getByRole('button', { name: /register group interest on whatsapp/i }));
    await waitFor(() => expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1));
    expect(firestoreMocks.setDoc.mock.calls[0][1]).toMatchObject({
      classFormatPreference: 'small_group',
      programInterest: 'Phonics',
    });
  });

  it('fires generate_lead only after a successful save and before WhatsApp opens', async () => {
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    render(<PublicAssessmentForm />);

    fillValidForm();

    fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));

    await waitFor(() => expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1));
    expect(firestoreMocks.setDoc).toHaveBeenCalledWith(
      { id: 'lead-123' },
      expect.objectContaining({
        parentName: 'Priya',
        childName: 'Aarav',
        whatsappNumber: '+919999999999',
        primaryPhone: '+919999999999',
        childAge: 7,
        programInterest: 'Phonics',
        mainConcern: 'Blending sounds to read words',
        urgency: null,
        requestedAt: 'server-timestamp',
        createdAt: 'server-timestamp',
        updatedAt: 'server-timestamp',
      }),
    );
    expect(firestoreMocks.setDoc.mock.calls[0]?.[1]).not.toHaveProperty('status');
    expect(firestoreMocks.setDoc.mock.calls[0]?.[1]).not.toHaveProperty('priority');
    await waitFor(() => expect(functionsMocks.enrichPublicLeadAttribution).toHaveBeenCalledTimes(1));
    expect(functionsMocks.httpsCallable).toHaveBeenCalledWith({}, 'enrichPublicLeadAttribution');
    expect(functionsMocks.enrichPublicLeadAttribution).toHaveBeenCalledWith(expect.objectContaining({
      leadId: 'lead-123',
      attribution: expect.objectContaining({
        landingPage: '/',
        conversionPage: '/',
      }),
    }));
    expect(trackingMocks.trackLeadFormSubmit).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackGenerateLead).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackGenerateLead).toHaveBeenCalledWith(expect.objectContaining({
      page_path: '/',
      form_name: 'public_assessment_form',
      source_context: 'public_assessment_form',
      lead_channel: 'assessment_form',
      lead_type: 'parent_assessment_request',
      form_id: 'public_assessment_form',
      source: 'public_assessment_form',
      value: 1,
    }));
    expect(trackingMocks.trackDemoRequestReceived).toHaveBeenCalledWith(expect.objectContaining({
      request_type: 'whatsapp_assessment_request',
      source_context: 'public_assessment_form',
    }));
    for (const tracker of [trackingMocks.trackLeadFormSubmit, trackingMocks.trackGenerateLead, trackingMocks.trackDemoRequestReceived]) {
      const [params] = tracker.mock.calls[0];
      for (const key of ['submission_id', 'childAge', 'mainConcern', 'parentName', 'childName', 'whatsapp']) {
        expect(params).not.toHaveProperty(key);
      }
    }
    expect(trackingMocks.trackDemoBookingComplete).not.toHaveBeenCalled();
    expect(trackingMocks.trackWhatsappClick).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackLeadFormError).not.toHaveBeenCalled();
    expect(globalThis.open).toHaveBeenCalledTimes(1);
    expect(globalThis.open).toHaveBeenCalledWith('about:blank', 'tinyStepsAssessmentWhatsApp');
    expect(popupWindow.opener).toBeNull();
    expect(popupLocationReplace).toHaveBeenCalledTimes(1);
    expect(locationAssignMock).not.toHaveBeenCalled();
    expect(anchorClick).not.toHaveBeenCalled();

    const whatsappUrl = popupLocationReplace.mock.calls[0]?.[0];
    expect(decodeURIComponent(whatsappUrl)).toContain('Parent name: Priya');
    expect(decodeURIComponent(whatsappUrl)).toContain('Child name: Aarav');
    expect(decodeURIComponent(whatsappUrl)).toContain('WhatsApp number: +919999999999');
    expect(decodeURIComponent(whatsappUrl)).toContain('Child age: 7');
    expect(decodeURIComponent(whatsappUrl)).toContain('Support area: Blending sounds to read words');

    const openOrder = (globalThis.open as any).mock.invocationCallOrder[0];
    const saveOrder = firestoreMocks.setDoc.mock.invocationCallOrder[0];
    const generateLeadOrder = trackingMocks.trackGenerateLead.mock.invocationCallOrder[0];
    const navigateOrder = popupLocationReplace.mock.invocationCallOrder[0];
    const whatsappOrder = trackingMocks.trackWhatsappClick.mock.invocationCallOrder[0];

    expect(openOrder).toBeLessThan(saveOrder);
    expect(saveOrder).toBeLessThan(generateLeadOrder);
    expect(generateLeadOrder).toBeLessThan(navigateOrder);
    expect(navigateOrder).toBeLessThan(whatsappOrder);
  });

  it('preserves the saved enquiry and shows direct contact options when the popup is blocked', async () => {
    vi.stubGlobal('open', vi.fn(() => null));
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    render(<PublicAssessmentForm />);

    fillValidForm();

    fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));

    await waitFor(() => expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1));
    expect(globalThis.open).toHaveBeenCalledTimes(1);
    expect(locationAssignMock).not.toHaveBeenCalled();
    expect(popupLocationReplace).not.toHaveBeenCalled();
    expect(anchorClick).not.toHaveBeenCalled();
    expect(trackingMocks.trackGenerateLead).toHaveBeenCalledTimes(1);
    // Popup blocking is not a successful WhatsApp handoff, let alone a sent message.
    expect(trackingMocks.trackWhatsappClick).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Tiny Steps has received your enquiry'));
    expect(screen.getByRole('status')).toHaveTextContent('WhatsApp was not opened automatically');
    expect(screen.getByRole('link', { name: 'Call Tiny Steps' })).toHaveAttribute('href', 'tel:+919618398383');
    const retryButton = screen.getByRole('button', { name: 'Open WhatsApp again' });
    expect(retryButton).not.toHaveAttribute('href');
    fireEvent.click(retryButton);
    expect(globalThis.open).toHaveBeenLastCalledWith(expect.stringMatching(/^https:\/\/wa\.me\//), '_blank', 'noopener,noreferrer');
    expect(trackingMocks.trackWhatsappClick).toHaveBeenCalledTimes(1);
    expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1);
  });

  it('keeps a saved lead and WhatsApp handoff successful when attribution enrichment fails', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    functionsMocks.enrichPublicLeadAttribution.mockRejectedValue(new Error('enrichment unavailable'));
    render(<PublicAssessmentForm />);

    fillValidForm();
    fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));

    await waitFor(() => expect(functionsMocks.enrichPublicLeadAttribution).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(warnSpy).toHaveBeenCalledTimes(1));
    expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackGenerateLead).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackLeadFormError).not.toHaveBeenCalled();
    expect(popupLocationReplace).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();

    warnSpy.mockRestore();
  });


  it.each(['functions/unavailable', 'functions/deadline-exceeded', 'functions/aborted'])(
    'retries one transient enrichment failure with identical evidence: %s', async code => {
      firestoreMocks.setDoc.mockResolvedValue(undefined);
      functionsMocks.enrichPublicLeadAttribution
        .mockRejectedValueOnce(Object.assign(new Error('synthetic transient'), { code }))
        .mockResolvedValueOnce({ data: { ok: true, alreadyEnriched: true } });
      render(<PublicAssessmentForm />);
      fillValidForm();
      fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));
      await waitFor(() => expect(functionsMocks.enrichPublicLeadAttribution).toHaveBeenCalledTimes(2));
      expect(functionsMocks.enrichPublicLeadAttribution.mock.calls[0][0])
        .toEqual(functionsMocks.enrichPublicLeadAttribution.mock.calls[1][0]);
      expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1);
      expect(trackingMocks.trackGenerateLead).toHaveBeenCalledTimes(1);
      expect(popupLocationReplace).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('status')).toBeInTheDocument();
    },
  );

  it('stops after one failed transient retry without affecting enquiry success', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    functionsMocks.enrichPublicLeadAttribution.mockRejectedValue(
      Object.assign(new Error('synthetic transient'), { code: 'functions/unavailable' }),
    );
    try {
      render(<PublicAssessmentForm />);
      fillValidForm();
      fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));
      await waitFor(() => expect(warnSpy).toHaveBeenCalledTimes(1));
      expect(functionsMocks.enrichPublicLeadAttribution).toHaveBeenCalledTimes(2);
      expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1);
      expect(trackingMocks.trackGenerateLead).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('status')).toBeInTheDocument();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('does not retry a rejected attribution permission request', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    functionsMocks.enrichPublicLeadAttribution.mockRejectedValue(
      Object.assign(new Error('synthetic denied'), { code: 'functions/permission-denied' }),
    );
    try {
      render(<PublicAssessmentForm />);
      fillValidForm();
      fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));
      await waitFor(() => expect(warnSpy).toHaveBeenCalledTimes(1));
      expect(functionsMocks.enrichPublicLeadAttribution).toHaveBeenCalledTimes(1);
      expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('status')).toBeInTheDocument();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('still opens WhatsApp and shows a warning when lead save fails', async () => {
    firestoreMocks.setDoc.mockRejectedValue(new Error('save failed'));
    render(<PublicAssessmentForm />);

    fillValidForm();

    fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));

    await waitFor(() => expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1));
    expect(trackingMocks.trackLeadFormSubmit).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackGenerateLead).not.toHaveBeenCalled();
    expect(trackingMocks.trackDemoBookingComplete).not.toHaveBeenCalled();
    expect(trackingMocks.trackDemoRequestReceived).not.toHaveBeenCalled();
    expect(trackingMocks.trackWhatsappClick).toHaveBeenCalledTimes(1);
    expect(globalThis.open).toHaveBeenCalledTimes(1);
    expect(popupLocationReplace).toHaveBeenCalledTimes(1);
    expect(locationAssignMock).not.toHaveBeenCalled();
    expect(anchorClick).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'We could not confirm that your enquiry was saved. Please retry the form or contact Tiny Steps directly using the options below.'
    );
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('link', { name: 'Call Tiny Steps' })).toHaveAttribute('href', 'tel:+919618398383');
    expect(screen.getByRole('button', { name: 'Send enquiry on WhatsApp' })).not.toHaveAttribute('href');
  });

  it('prevents duplicate lead creation on double submit', async () => {
    let resolveSave: (() => void) | undefined;
    firestoreMocks.setDoc.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = () => resolve();
        }),
    );
    render(<PublicAssessmentForm />);

    fillValidForm();

    const submitButton = screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i });
    fireEvent.click(submitButton);
    fireEvent.click(submitButton);

    await waitFor(() => expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1));
    expect(globalThis.open).toHaveBeenCalledTimes(1);

    resolveSave?.();

    await waitFor(() => expect(trackingMocks.trackGenerateLead).toHaveBeenCalledTimes(1));
    expect(popupLocationReplace).toHaveBeenCalledTimes(1);
    expect(locationAssignMock).not.toHaveBeenCalled();
    expect(anchorClick).not.toHaveBeenCalled();
  });

  it('recovers an already saved enquiry via the existing callable without repeating the create', async () => {
    firestoreMocks.setDoc.mockRejectedValueOnce(new Error('network response lost'));
    render(<PublicAssessmentForm />);
    fillValidForm();
    const button = screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByText(/could not confirm that your enquiry was saved/i)).toBeInTheDocument());
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole('status')).toBeInTheDocument());
    expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1);
    expect(functionsMocks.enrichPublicLeadAttribution).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackGenerateLead).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('ts_public_assessment_pending_lead_id_v1')).toBeNull();
  });

  it('retries a create only after the original receipt is explicitly absent', async () => {
    firestoreMocks.setDoc.mockRejectedValueOnce(new Error('network response lost')).mockResolvedValueOnce(undefined);
    functionsMocks.enrichPublicLeadAttribution.mockRejectedValueOnce(Object.assign(new Error('missing'), { code: 'functions/not-found' }));
    render(<PublicAssessmentForm />);
    fillValidForm();
    const button = screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByText(/could not confirm that your enquiry was saved/i)).toBeInTheDocument());
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole('status')).toBeInTheDocument());
    expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(2);
    expect(firestoreMocks.doc).toHaveBeenLastCalledWith({}, 'leads', 'lead-123');
    expect(trackingMocks.trackGenerateLead).toHaveBeenCalledTimes(1);
  });

  it('does not repeat a create when receipt confirmation is unavailable', async () => {
    firestoreMocks.setDoc.mockRejectedValueOnce(new Error('network response lost'));
    functionsMocks.enrichPublicLeadAttribution.mockRejectedValueOnce(Object.assign(new Error('unavailable'), { code: 'functions/unavailable' }));
    render(<PublicAssessmentForm />);
    fillValidForm();
    const button = screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByText(/could not confirm that your enquiry was saved/i)).toBeInTheDocument());
    fireEvent.click(button);
    await waitFor(() => expect(functionsMocks.enrichPublicLeadAttribution).toHaveBeenCalledTimes(1));
    expect(firestoreMocks.setDoc).toHaveBeenCalledTimes(1);
    expect(trackingMocks.trackGenerateLead).not.toHaveBeenCalled();
  });

  it('ignores a stale persisted id from another form', async () => {
    window.sessionStorage.setItem('ts_public_assessment_pending_lead_id_v1', 'unrelated-id');
    firestoreMocks.setDoc.mockResolvedValue(undefined);
    render(<PublicAssessmentForm />);
    fillValidForm();
    fireEvent.submit(screen.getByRole('button', { name: /(?:book free 35-minute demo on whatsapp|request free 35-minute demo)/i }));
    await waitFor(() => expect(screen.getByRole('status')).toBeInTheDocument());
    expect(firestoreMocks.doc).not.toHaveBeenCalledWith({}, 'leads', 'unrelated-id');
    expect(window.sessionStorage.getItem('ts_public_assessment_pending_lead_id_v1')).toBeNull();
  });

  it('does not render the urgency field in the public form', () => {
    render(<PublicAssessmentForm />);

    expect(screen.queryByLabelText(/when do you want to start/i)).toBeNull();
  });
});
