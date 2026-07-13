"use client";

import { useState, useEffect } from "react";
import { Save, Mail, Clock, PlusCircle } from "lucide-react";

export default function ReminderSettingsPage() {
  const [settings, setSettings] = useState([]);
  const [emailInput, setEmailInput] = useState(""); // Penampung input string email
  const [formData, setFormData] = useState({
    reminder_type: "request",
    threshold_days: 0,
    threshold_hours: 0,
    threshold_minutes: 0,
    is_active: true
  });

  const fetchSettings = async () => {
    const res = await fetch("http://localhost:8080/api/reminder-settings");
    const data = await res.json();
    setSettings(data || []);
  };

  useEffect(() => { fetchSettings(); }, []);

  const handleSave = async () => {
    // Ubah string email menjadi array
    const emailsArray = emailInput.split(",").map(email => email.trim()).filter(e => e !== "");
    
    const payload = { ...formData, target_emails: emailsArray };

    const res = await fetch("http://localhost:8080/api/reminder-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      alert("Pengaturan Berhasil!");
      fetchSettings();
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1 style={{ color: '#0c4a6e', fontWeight: 'bold' }}>Master Konfigurasi Reminder</h1>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginTop: '1.5rem' }}>
        <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
          
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>KATEGORI</label>
            <select value={formData.reminder_type} onChange={(e) => setFormData({...formData, reminder_type: e.target.value})} style={{ width: '100%', padding: '0.5rem', marginTop: '0.4rem' }}>
              <option value="request">Request</option>
              <option value="settlement">Settlement</option>
            </select>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>EMAIL PENERIMA (Pisahkan dengan koma)</label>
            <textarea 
              value={emailInput} 
              onChange={(e) => setEmailInput(e.target.value)} 
              placeholder="email1@test.com, email2@test.com"
              style={{ width: '100%', padding: '0.5rem', marginTop: '0.4rem', minHeight: '60px' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
            <div>
              <label style={{ fontSize: '0.75rem' }}>HARI</label>
              <input type="number" value={formData.threshold_days} onChange={(e) => setFormData({...formData, threshold_days: parseInt(e.target.value)})} style={{ width: '100%', padding: '0.5rem' }} />
            </div>
            <div>
              <label style={{ fontSize: '0.75rem' }}>JAM</label>
              <input type="number" value={formData.threshold_hours} onChange={(e) => setFormData({...formData, threshold_hours: parseInt(e.target.value)})} style={{ width: '100%', padding: '0.5rem' }} />
            </div>
            <div>
              <label style={{ fontSize: '0.75rem' }}>MENIT</label>
              <input type="number" value={formData.threshold_minutes} onChange={(e) => setFormData({...formData, threshold_minutes: parseInt(e.target.value)})} style={{ width: '100%', padding: '0.5rem' }} />
            </div>
          </div>

          <button onClick={handleSave} style={{ width: '100%', backgroundColor: '#0077e6', color: 'white', padding: '0.75rem', border: 'none', borderRadius: '0.5rem', marginTop: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}>
            SIMPAN PENGATURAN
          </button>
        </div>

        {/* LIST SUMMARY */}
        <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '1rem', marginBottom: '1rem' }}>Konfigurasi Terdaftar</h3>
          {settings.map(s => (
            <div key={s.id} style={{ padding: '1rem', borderBottom: '1px solid #f1f5f9', backgroundColor: '#f8fafc', borderRadius: '0.5rem', marginBottom: '0.5rem' }}>
              <div style={{ fontWeight: 'bold', color: '#0077e6' }}>{s.reminder_type.toUpperCase()}</div>
              <div style={{ fontSize: '0.8rem', marginTop: '0.3rem' }}>
                <strong>Emails:</strong> {s.target_emails.join(", ")}
              </div>
              <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
                <strong>Threshold:</strong> {s.threshold_days} Hari, {s.threshold_hours} Jam, {s.threshold_minutes} Menit
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}