// src/pages/admin/StudentManagement/CreateStudentForm.tsx
import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { httpsCallable } from 'firebase/functions';
import { collection, getDocs, query, where } from 'firebase/firestore';

import { db, functions } from '../../../lib/firebaseConfig';

import { Button } from '@components/ui/button';
import { Input } from '@components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from '@components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@components/ui/form';
import { toast } from '@components/hooks/use-toast';

import { User } from '../../../types/User';

const COUNTRY_OPTIONS = [
  { label: 'India', code: 'IN' },
  { label: 'United Arab Emirates', code: 'AE' },
  { label: 'Australia', code: 'AU' },
  { label: 'United States', code: 'US' },
  { label: 'United Kingdom', code: 'GB' },
  { label: 'Singapore', code: 'SG' },
] as const;

const COUNTRY_CODE_REGEX = /^[A-Z]{2}$/;
const COUNTRY_NONE_VALUE = '__none__';

function normalizeCountryCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  if (!normalized) return null;
  if (!COUNTRY_CODE_REGEX.test(normalized)) return null;
  return normalized;
}

const createStudentSchema = z.object({
  parentId: z.string().min(1, 'Select a parent'),
  fullName: z.string().min(2, 'Name required'),

  // ✅ Age in years (2–15), stored as number
  ageYears: z.preprocess(
    (v) => {
      // RHF Input gives string; convert safely to number
      if (v === '' || v === null || v === undefined) return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : undefined;
    },
    // ✅ FIX: your zod version doesn't support required_error
    z
      .number({ message: 'Age required' })
      .int('Age must be a whole number')
      .min(2, 'Age must be at least 2')
      .max(15, 'Age must be 15 or less'),
  ),

  grade: z.string().min(1, 'Select grade'),

  // With default() zod makes this optional in the TS type
  status: z.enum(['active', 'suspended', 'archived']).default('active'),
  countryCode: z.string().optional(),
});

type FormData = z.infer<typeof createStudentSchema>;

interface Props {
  onStudentCreated?: (studentId: string) => void;
  defaultParentId?: string | null;
  /** Central admin only: reuse the canonical create flow for one reviewed parent. */
  lockedParent?: {id: string; displayName: string};
  schoolClassOptions?: string[];
  initialSchoolClass?: string;
  initialStudentName?: string;
  initialAgeYears?: number | null;
}

export function CreateStudentForm({ onStudentCreated, defaultParentId, lockedParent, schoolClassOptions, initialSchoolClass, initialStudentName, initialAgeYears }: Props) {
  const initialParentId = lockedParent?.id || defaultParentId || '';
  const initialGrade=initialSchoolClass&&schoolClassOptions?.includes(initialSchoolClass)?initialSchoolClass:'';
  const [open, setOpen] = useState(false);
  const [parents, setParents] = useState<User[]>([]);

  // NOTE: we don't pass a generic here; we also cast resolver to any.
  // This avoids the Control<TFieldValues> / Resolver<TFieldValues> conflict
  // you’re seeing with your RHF + resolver versions.
  const form = useForm({
    resolver: zodResolver(createStudentSchema) as any,
    defaultValues: {
      parentId: initialParentId,
      fullName: initialStudentName ?? '',
      ageYears: (initialAgeYears ?? '') as any, // start empty, validated by schema on submit
      grade: initialGrade,
      status: 'active',
      countryCode: COUNTRY_NONE_VALUE,
    } as any,
  });

  const { isSubmitting } = form.formState;

  // Load parents when dialog opens
  useEffect(() => {
    if (!open || lockedParent) return;

    const loadParents = async () => {
      try {
        const qParents = query(
          collection(db, 'users'),
          where('role', '==', 'parent'),
        );
        const snap = await getDocs(qParents);
        const allParents = snap.docs.map(
          (d) => ({ id: d.id, ...(d.data() as any) }) as User,
        );
        setParents(allParents);
      } catch (err) {
        console.error(err);
        toast({
          title: 'Error',
          description: 'Failed to load parents',
          variant: 'destructive',
        });
      }
    };

    void loadParents();
  }, [open, lockedParent]);

  // Apply defaultParentId when opening or when prop changes
  useEffect(() => {
    if (open && initialParentId) {
      form.setValue('parentId', initialParentId as any);
    }
  }, [open, initialParentId, form]);

  const onSubmit = async (values: FormData) => {
    try {
      if(schoolClassOptions&&!schoolClassOptions.includes(values.grade))throw new Error('Select a configured school class.');
      const status = values.status ?? 'active';

      const payload = {
        parentId: lockedParent?.id || values.parentId,
        fullName: values.fullName,
        ageYears: values.ageYears,
        grade: values.grade,
        status,
        countryCode:
          values.countryCode === COUNTRY_NONE_VALUE
            ? undefined
            : normalizeCountryCode(values.countryCode),
      };

      const createStudentFn = httpsCallable(functions, 'adminCreateStudent');
      const result = await createStudentFn(payload);
      const created = result.data as { success?: boolean; kidId?: string; error?: string } | undefined;

      if (created?.success === false) {
        throw new Error(created.error || 'Failed to create student');
      }
      if (!created?.kidId) {
        throw new Error('Student created but ID was not returned');
      }

      toast({
        title: 'Student created',
        description: `${values.fullName} created successfully`,
      });

      setOpen(false);
      form.reset({
        parentId: initialParentId,
        fullName: initialStudentName ?? '',
        ageYears: (initialAgeYears ?? '') as any,
        grade: initialGrade,
        status: 'active',
        countryCode: COUNTRY_NONE_VALUE,
      } as any);

      onStudentCreated?.(created.kidId);
    } catch (err: any) {
      console.error(err);
      const code = err?.code || err?.status || null;
      let description = err?.message || 'Failed to create student';
      if (code === 'already-exists' || /already exists|already taken|duplicate/i.test(description)) {
        description = 'A student with the same name already exists under this parent. Use a different name.';
      } else if (code === 'permission-denied') {
        description = 'You do not have permission to create students.';
      }
      toast({
        title: 'Error',
        description,
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Create Student</Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Create Student</DialogTitle>
          <DialogDescription>
            Fill in basic information to create a new student profile and associate it with a parent.
            <br />
            <span className="text-xs text-muted-foreground">
              We only ask for age (years). Date of birth is not required.
            </span>
          </DialogDescription>
        </DialogHeader>

        <Form {...(form as any)}>
          <form
            onSubmit={form.handleSubmit((values) => onSubmit(values as any))}
            className="space-y-4"
          >
            {/* Parent */}
            <FormField
              control={form.control as any}
              name="parentId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Select Primary Parent</FormLabel>
                  <FormControl>
                    {lockedParent ? <Input value={lockedParent.displayName} readOnly aria-label="Reviewed parent" /> : <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select parent" />
                      </SelectTrigger>
                      <SelectContent>
                        {parents.map((p) => {
                          const id = (p as any).id || (p as any).uid;
                          const labelName = p.name || p.email;
                          return (
                            <SelectItem key={id} value={id}>
                              {p.email} — {labelName}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>}
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Full name */}
            <FormField
              control={form.control as any}
              name="fullName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Child Name" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* ✅ Age (years) */}
            <FormField
              control={form.control as any}
              name="ageYears"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Age (years)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={2}
                      max={15}
                      step={1}
                      placeholder="e.g., 5"
                      value={(field.value ?? '') as any}
                      onChange={(e) => field.onChange(e.target.value)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Grade */}
            <FormField
              control={form.control as any}
              name="grade"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{schoolClassOptions?'School class':'Grade'}</FormLabel>
                  <FormControl>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue placeholder={schoolClassOptions?'Select class':'Select grade'} />
                      </SelectTrigger>
                      <SelectContent>
                        {(schoolClassOptions??['Pre-K','KG','Grade 1','Grade 2','Grade 3']).map(grade=><SelectItem key={grade} value={grade}>{grade}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control as any}
              name="countryCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Country (optional)</FormLabel>
                  <FormControl>
                    <Select
                      value={(field.value || COUNTRY_NONE_VALUE) as string}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select country" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={COUNTRY_NONE_VALUE}>Other / blank</SelectItem>
                        {COUNTRY_OPTIONS.map((option) => (
                          <SelectItem key={option.code} value={option.code}>
                            {option.label} — {option.code}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Footer actions */}
            <DialogFooter className="flex justify-end space-x-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Creating…' : 'Create'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export default CreateStudentForm;
