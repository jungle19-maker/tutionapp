import { useEffect, useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { Modal, Button, Avatar } from '../ui/index.jsx';
import { studentsApi } from '../../api/index.js';
import { getErrorMessage } from '../../api/client.js';
import { useToast } from '../../context/ToastContext.jsx';
import { getTodayStr } from '../../utils/format.js';

const EMPTY = {
  admissionNumber: '',
  fullName: '',
  className: '10',
  section: 'A',
  schoolName: '',
  parentName: '',
  parentPhone: '',
  address: '',
  admissionDate: getTodayStr(),
  monthlyFee: '2500',
  isActive: true,
  notes: '',
};

export default function StudentFormModal({ open, onClose, student, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    setError('');
    setPhotoFile(null);
    if (student) {
      setForm({
        admissionNumber: student.admissionNumber || '',
        fullName: student.fullName || '',
        className: student.className || '',
        section: student.section || 'A',
        schoolName: student.schoolName || '',
        parentName: student.parentName || '',
        parentPhone: student.parentPhone || '',
        address: student.address || '',
        admissionDate: student.admissionDate || getTodayStr(),
        monthlyFee: String(student.monthlyFee ?? ''),
        isActive: student.isActive ?? true,
        notes: student.notes || '',
      });
      setPhotoPreview(student.photoUrl || null);
    } else {
      setForm({ ...EMPTY, admissionDate: getTodayStr() });
      setPhotoPreview(null);
    }
  }, [open, student]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please select a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image size must be 2 MB or smaller.');
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleRemoveExistingPhoto = async () => {
    if (photoFile) {
      setPhotoFile(null);
      setPhotoPreview(student?.photoUrl || null);
      return;
    }
    if (!student?.hasPhoto) return;
    try {
      await studentsApi.removePhoto(student._id);
      setPhotoPreview(null);
      toast.success('Photo removed');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        monthlyFee: Number(form.monthlyFee),
        admissionNumber: form.admissionNumber.trim().toUpperCase(),
        section: form.section.trim().toUpperCase(),
      };

      const res = student
        ? await studentsApi.update(student._id, payload)
        : await studentsApi.create(payload);

      let saved = res.student;
      if (photoFile) {
        const photoRes = await studentsApi.uploadPhoto(saved._id, photoFile);
        saved = photoRes.student;
      }

      toast.success(student ? 'Student details updated' : 'Student added successfully');
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={student ? 'Edit Student' : 'Add New Student'}
      subtitle={student ? `Admission No: ${student.admissionNumber}` : 'Register a new student in Rishi Classes'}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Photo Picker */}
        <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
          <Avatar name={form.fullName || 'New'} src={photoPreview} size="xl" />
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Profile Photo</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              JPG, PNG, or WEBP • Max 2 MB • Stored privately for admin access only
            </p>
            <div className="flex items-center gap-2 pt-1">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Camera className="w-3.5 h-3.5" /> {photoPreview ? 'Change Photo' : 'Upload Photo'}
              </Button>
              {photoPreview && (
                <Button variant="ghost" size="sm" onClick={handleRemoveExistingPhoto} className="text-rose-600">
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-text">Full Name *</label>
            <input className="input-field" value={form.fullName} onChange={set('fullName')} placeholder="e.g., Aarav Sharma" required />
          </div>
          <div>
            <label className="label-text">Admission Number *</label>
            <input
              className="input-field uppercase"
              value={form.admissionNumber}
              onChange={set('admissionNumber')}
              placeholder="e.g., RC2026-011"
              required
            />
          </div>
          <div>
            <label className="label-text">Class *</label>
            <input className="input-field" value={form.className} onChange={set('className')} placeholder="e.g., 10" required />
          </div>
          <div>
            <label className="label-text">Section</label>
            <input className="input-field uppercase" value={form.section} onChange={set('section')} placeholder="A" />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">School Name *</label>
            <input className="input-field" value={form.schoolName} onChange={set('schoolName')} placeholder="e.g., Delhi Public School" required />
          </div>
          <div>
            <label className="label-text">Parent / Guardian Name</label>
            <input className="input-field" value={form.parentName} onChange={set('parentName')} placeholder="e.g., Rajesh Sharma" />
          </div>
          <div>
            <label className="label-text">Parent Contact Number *</label>
            <input className="input-field" value={form.parentPhone} onChange={set('parentPhone')} placeholder="e.g., 9876543210" required />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Address</label>
            <textarea className="input-field" rows={2} value={form.address} onChange={set('address')} placeholder="Residential address (optional)" />
          </div>
          <div>
            <label className="label-text">Admission Date *</label>
            <input type="date" className="input-field" value={form.admissionDate} onChange={set('admissionDate')} required />
          </div>
          <div>
            <label className="label-text">Monthly Tuition Fee (₹) *</label>
            <input type="number" min="0" step="1" className="input-field" value={form.monthlyFee} onChange={set('monthlyFee')} required />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Internal Notes (Optional)</label>
            <input className="input-field" value={form.notes} onChange={set('notes')} placeholder="Batch timing, scholarship note, etc." />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
            className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500"
          />
          Active student (included in daily attendance, fees & active reports)
        </label>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" loading={saving}>{student ? 'Save Changes' : 'Add Student'}</Button>
        </div>
      </form>
    </Modal>
  );
}
