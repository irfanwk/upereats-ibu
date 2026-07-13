"use client";

import { useState, useEffect } from "react";
import { Save, Clock, Mail, CalendarClock, Info } from "lucide-react";

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState("order");

  // State untuk Pemesanan (Batas H- Pesan Makanan)
  const [orderSetting, setOrderSetting] = useState({
    min_days_before: 3,
  });

  // State untuk Reminder (Kapan Kalender/Email dikirim)
  const [reminderSetting, setReminderSetting] = useState({
    reminder_days: 1,
    reminder_time: "09:00",
    target_emails: "std33220311@gmail.com, susantymeredita@gmail.com"
  });

  // State untuk Redaksi Email
  const [emailTemplate, setEmailTemplate] = useState({
    target_role: "asset",
    trigger_event: "on_create",
    subject: "[UPEReats] Notifikasi Pesanan Baru: {request_code}",
    greeting: "Halo Tim Asset / Penyedia,",
    body: "Terdapat permohonan konsumsi baru yang perlu dipersiapkan. Berikut rinciannya:\n\nKegiatan: {event_name}\nTanggal: {event_date}\nJumlah: {total_pax} Pax\nPemohon: {requestor_name}\n\nMohon untuk segera ditindaklanjuti.",
    closing: "Terima kasih,\nSistem UPEReats"
  });

  const handleSaveOrder = () => {
    // Simulasi penyimpanan (Nantinya dihubungkan ke endpoint Backend Go)
    alert("Pengaturan Batas Pemesanan Berhasil Disimpan!");
  };

  const handleSaveReminder = () => {
    // Simulasi penyimpanan
    alert("Pengaturan Pengingat Berhasil Disimpan!");
  };

  const handleSaveEmail = () => {
    // Simulasi penyimpanan
    alert("Pengaturan Redaksi Email Berhasil Disimpan!");
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground">System Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Kelola aturan pemesanan, jadwal pengingat, dan template redaksi email.</p>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar Menu Tabs */}
        <div className="w-full md:w-64 flex-shrink-0">
          <div className="bg-background border border-border rounded-xl overflow-hidden shadow-sm">
            <button 
              onClick={() => setActiveTab("order")}
              className={`w-full flex items-center gap-3 px-5 py-4 text-sm font-semibold transition-colors border-b border-border/50 ${activeTab === "order" ? "bg-primary/10 text-primary border-l-4 border-l-primary" : "text-muted-foreground hover:bg-muted border-l-4 border-l-transparent"}`}
            >
              <CalendarClock size={18} /> Batas Pemesanan
            </button>
            <button 
              onClick={() => setActiveTab("reminder")}
              className={`w-full flex items-center gap-3 px-5 py-4 text-sm font-semibold transition-colors border-b border-border/50 ${activeTab === "reminder" ? "bg-primary/10 text-primary border-l-4 border-l-primary" : "text-muted-foreground hover:bg-muted border-l-4 border-l-transparent"}`}
            >
              <Clock size={18} /> Jadwal Pengingat
            </button>
            <button 
              onClick={() => setActiveTab("email")}
              className={`w-full flex items-center gap-3 px-5 py-4 text-sm font-semibold transition-colors ${activeTab === "email" ? "bg-primary/10 text-primary border-l-4 border-l-primary" : "text-muted-foreground hover:bg-muted border-l-4 border-l-transparent"}`}
            >
              <Mail size={18} /> Redaksi Email
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1">
          
          {/* TAB 1: BATAS PEMESANAN */}
          {activeTab === "order" && (
            <div className="bg-background border border-border rounded-xl shadow-sm p-6 animate-in fade-in zoom-in duration-200">
              <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
                <CalendarClock size={20} className="text-primary" /> Pengaturan Batas Waktu Order
              </h2>
              <div className="bg-primary/10 text-primary p-4 rounded-lg text-sm mb-6 flex gap-3 items-start border border-primary/20">
                <Info size={18} className="flex-shrink-0 mt-0.5" />
                <p>Atur batas minimal hari (H-) agar Requestor tidak bisa memesan makanan mendadak. Saat ini diset <strong>H-{orderSetting.min_days_before}</strong> sebelum hari acara.</p>
              </div>

              <div className="mb-6">
                <label className="block text-sm font-bold text-foreground mb-2">Batas Minimum Pemesanan</label>
                <div className="flex items-center gap-3">
                  <span className="text-muted-foreground font-medium">H -</span>
                  <input 
                    type="number" 
                    min="1"
                    value={orderSetting.min_days_before} 
                    onChange={(e) => setOrderSetting({...orderSetting, min_days_before: parseInt(e.target.value) || 0})}
                    className="w-24 p-2.5 border border-input rounded-lg focus:ring-2 focus:ring-ring outline-none text-center font-bold text-foreground"
                  />
                  <span className="text-muted-foreground text-sm">Hari sebelum tanggal kegiatan</span>
                </div>
              </div>

              <div className="pt-4 border-t border-border flex justify-end">
                <button onClick={handleSaveOrder} className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-2.5 rounded-lg font-bold shadow-md transition">
                  <Save size={18} /> Simpan Aturan
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: PENGINGAT (REMINDER) */}
          {activeTab === "reminder" && (
            <div className="bg-background border border-border rounded-xl shadow-sm p-6 animate-in fade-in zoom-in duration-200">
              <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
                <Clock size={20} className="text-primary" /> Konfigurasi Notifikasi & Pengingat
              </h2>
              <p className="text-sm text-muted-foreground mb-6">Tentukan kapan sistem (Worker Go) akan mengirimkan kalender/email pengingat (Reminder) ke staf Asset.</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-bold text-foreground mb-2">Kirim Pengingat Pada</label>
                  <div className="flex items-center gap-3">
                    <span className="text-muted-foreground font-medium">H -</span>
                    <input 
                      type="number" 
                      min="0"
                      value={reminderSetting.reminder_days} 
                      onChange={(e) => setReminderSetting({...reminderSetting, reminder_days: parseInt(e.target.value) || 0})}
                      className="w-24 p-2.5 border border-input rounded-lg focus:ring-2 focus:ring-ring outline-none text-center font-bold text-foreground"
                    />
                    <span className="text-muted-foreground text-sm">Hari</span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-foreground mb-2">Jam Pengiriman</label>
                  <input 
                    type="time" 
                    value={reminderSetting.reminder_time} 
                    onChange={(e) => setReminderSetting({...reminderSetting, reminder_time: e.target.value})}
                    className="w-full p-2.5 border border-input rounded-lg focus:ring-2 focus:ring-ring outline-none font-medium text-foreground"
                  />
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-sm font-bold text-foreground mb-2">Email Penerima Pengingat <span className="text-muted-foreground font-normal">(Pisahkan dengan koma)</span></label>
                <textarea 
                  value={reminderSetting.target_emails} 
                  onChange={(e) => setReminderSetting({...reminderSetting, target_emails: e.target.value})}
                  className="w-full p-3 border border-input rounded-lg focus:ring-2 focus:ring-ring outline-none min-h-[80px]"
                  placeholder="contoh: asset1@pertamina.com, asset2@pertamina.com"
                />
              </div>

              <div className="pt-4 border-t border-border flex justify-end">
                <button onClick={handleSaveReminder} className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-2.5 rounded-lg font-bold shadow-md transition">
                  <Save size={18} /> Simpan Pengingat
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: REDAKSI EMAIL */}
          {activeTab === "email" && (
            <div className="bg-background border border-border rounded-xl shadow-sm p-6 animate-in fade-in zoom-in duration-200">
              <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
                <Mail size={20} className="text-primary" /> Pengaturan Redaksi Email
              </h2>
              
              <div className="bg-muted p-4 rounded-lg border border-border mb-6">
                <h4 className="text-xs font-bold text-muted-foreground uppercase mb-2">Variabel Dinamis (Gunakan di dalam teks):</h4>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="bg-primary/10 text-primary px-2 py-1 rounded font-mono">{`{request_code}`}</span>
                  <span className="bg-primary/10 text-primary px-2 py-1 rounded font-mono">{`{event_name}`}</span>
                  <span className="bg-primary/10 text-primary px-2 py-1 rounded font-mono">{`{event_date}`}</span>
                  <span className="bg-primary/10 text-primary px-2 py-1 rounded font-mono">{`{total_pax}`}</span>
                  <span className="bg-primary/10 text-primary px-2 py-1 rounded font-mono">{`{requestor_name}`}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-2">Teks dengan tanda kurung kurawal akan otomatis digantikan oleh sistem dengan data asli saat email dikirim.</p>
              </div>

              <div className="space-y-5 mb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-muted p-4 rounded-lg border border-border">
                  <div>
                    <label className="block text-sm font-bold text-foreground mb-2">Penerima Email (Role)</label>
                    <select 
                      value={emailTemplate.target_role}
                      onChange={(e) => setEmailTemplate({...emailTemplate, target_role: e.target.value})}
                      className="w-full p-2.5 border border-input rounded-lg focus:ring-2 focus:ring-ring outline-none text-foreground bg-background shadow-sm"
                    >
                      <option value="asset">Staff Asset</option>
                      <option value="requestor">Requestor</option>
                      <option value="all">Semua Pihak Terkait</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-foreground mb-2">Pemicu Pengiriman (Trigger)</label>
                    <select 
                      value={emailTemplate.trigger_event}
                      onChange={(e) => setEmailTemplate({...emailTemplate, trigger_event: e.target.value})}
                      className="w-full p-2.5 border border-input rounded-lg focus:ring-2 focus:ring-ring outline-none text-foreground bg-background shadow-sm"
                    >
                      <option value="on_create">Saat Request Baru Dibuat</option>
                      <option value="status_ready">Saat Status Diubah Menjadi READY</option>
                      <option value="status_settled">Saat Status Diubah Menjadi SETTLED</option>
                      <option value="status_cancelled">Saat Request Dibatalkan (CANCELLED)</option>
                      <option value="on_reminder">Saat Pengiriman Reminder (H-x)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-foreground mb-2">Subject Email</label>
                  <input 
                    type="text" 
                    value={emailTemplate.subject} 
                    onChange={(e) => setEmailTemplate({...emailTemplate, subject: e.target.value})}
                    className="w-full p-2.5 border border-input rounded-lg focus:ring-2 focus:ring-ring outline-none font-medium text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-foreground mb-2">Salam Pembuka</label>
                  <input 
                    type="text" 
                    value={emailTemplate.greeting} 
                    onChange={(e) => setEmailTemplate({...emailTemplate, greeting: e.target.value})}
                    className="w-full p-2.5 border border-input rounded-lg focus:ring-2 focus:ring-ring outline-none text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-foreground mb-2">Isi Pesan (Body)</label>
                  <textarea 
                    value={emailTemplate.body} 
                    onChange={(e) => setEmailTemplate({...emailTemplate, body: e.target.value})}
                    className="w-full p-3 border border-input rounded-lg focus:ring-2 focus:ring-ring outline-none min-h-[140px] text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-foreground mb-2">Salam Penutup</label>
                  <textarea 
                    value={emailTemplate.closing} 
                    onChange={(e) => setEmailTemplate({...emailTemplate, closing: e.target.value})}
                    className="w-full p-3 border border-input rounded-lg focus:ring-2 focus:ring-ring outline-none min-h-[80px] text-foreground"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-border flex justify-end">
                <button onClick={handleSaveEmail} className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-2.5 rounded-lg font-bold shadow-md transition">
                  <Save size={18} /> Simpan Template
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}