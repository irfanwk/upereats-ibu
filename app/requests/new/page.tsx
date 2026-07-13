"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Clock, Calendar, Send, Package, Utensils, CheckCircle, AlertTriangle } from "lucide-react";

export default function CompleteRequestPage() {
  // 1. STATE MANAGEMENT
  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [participantType, setParticipantType] = useState("MAHASISWA");
  const [totalPax, setTotalPax] = useState(0);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("11:00");
  const [duration, setDuration] = useState(2);
  const [items, setItems] = useState([{ consumption_type: "SNACK", notes: "" }]);
  const [user, setUser] = useState<any>(null);
  // State untuk kontrol Log Status
  const [submittedData, setSubmittedData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // 2. LOGIC: HITUNG DURASI
  useEffect(() => {
    if (startTime && endTime) {
      const start = new Date(`2000-01-01T${startTime}:00`);
      const end = new Date(`2000-01-01T${endTime}:00`);
      const diff = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
      setDuration(diff > 0 ? diff : 0);

      // Proteksi aturan durasi
      if (diff <= 5 && items.length > 1) {
        setItems([items[0]]);
      }
    }
  }, [startTime, endTime]);

  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    } else {
      window.location.href = "/login"; // Redirect jika belum login
    }
  }, []);

  // 3. HANDLER: SUBMIT KE GOLANG
  const handleSubmit = async () => {
    setIsLoading(true);
    const payload = {
      requestor_id: user.id, // Default ID
      department_id: user.department_id,
      event_name: eventName,
      event_date: eventDate,
      start_time: startTime,
      end_time: endTime,
      participant_type: participantType,
      total_pax: totalPax,
      items: items.map(item => ({
        consumption_type: item.consumption_type,
        notes: item.notes || "-"
      }))
    };

    try {
      const res = await fetch("http://localhost:8080/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const data = await res.json();
        setSubmittedData(data); // Memunculkan Log Status
        alert("Request berhasil dikirim!");
      } else {
        const errorMsg = await res.text();
        alert("Gagal: " + errorMsg);
      }
    } catch (err) {
      alert("Koneksi ke backend gagal. Pastikan main.go berjalan.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ padding: '2rem', maxWidth: '900px', margin: '0 auto', fontFamily: 'sans-serif', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      
      {/* HEADER */}
      <div style={{ backgroundColor: '#0077e6', color: 'white', padding: '1.5rem', borderRadius: '0.75rem', marginBottom: '1.5rem' }}>
        <h2 style={{ margin: 0 }}>Request Konsumsi - UPEReats</h2>
        <p style={{ fontSize: '0.85rem', opacity: 0.9 }}>Pastikan pengajuan dilakukan minimal H-3.</p>
      </div>

      <div style={{ marginBottom: '1.5rem', fontSize: '0.9rem', color: '#475569', padding: '0 0.5rem' }}>
         Halo, <strong>{user?.full_name || "Loading..." }</strong> ({user?.department_name || "-"})
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
        
        {/* KOLOM KIRI: INFO ACARA */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <section style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b' }}>NAMA ACARA</label>
              <input type="text" value={eventName} onChange={(e) => setEventName(e.target.value)} style={{ width: '100%', padding: '0.6rem', marginTop: '0.4rem', border: '1px solid #cbd5e1', borderRadius: '0.4rem' }} placeholder="Contoh: Rapat Koordinasi" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>TANGGAL</label>
                <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} style={{ width: '100%', padding: '0.5rem', marginTop: '0.4rem' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>MULAI</label>
                <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} style={{ width: '100%', padding: '0.5rem', marginTop: '0.4rem' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>SELESAI</label>
                <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} style={{ width: '100%', padding: '0.5rem', marginTop: '0.4rem' }} />
              </div>
            </div>
          </section>

          {/* TABEL ITEM */}
          <section style={{ backgroundColor: 'white', borderRadius: '0.75rem', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            <div style={{ padding: '0.75rem 1rem', backgroundColor: '#f8fafc', fontWeight: 'bold', fontSize: '0.8rem', borderBottom: '1px solid #e2e8f0' }}>DETAIL KONSUMSI</div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <tbody>
                {items.map((item, index) => (
                  <tr key={index} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '1rem' }}>
                      <select value={item.consumption_type} style={{ width: '100%', padding: '0.4rem' }} onChange={(e) => {
                        const newItems = [...items];
                        newItems[index].consumption_type = e.target.value;
                        setItems(newItems);
                      }}>
                        <option value="SNACK">SNACK</option>
                        {duration >= 3 && <option value="MAKAN_BERAT">MAKAN BERAT</option>}
                      </select>
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <input type="text" placeholder="Catatan (opsional)..." value={item.notes} onChange={(e) => {
                        const newItems = [...items];
                        newItems[index].notes = e.target.value;
                        setItems(newItems);
                      }} style={{ width: '100%', padding: '0.4rem' }} />
                    </td>
                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                      {index > 0 && <button onClick={() => setItems(items.filter((_, i) => i !== index))} style={{ color: '#ef4444', border: 'none', background: 'none', cursor: 'pointer' }}><Trash2 size={16}/></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {duration > 5 ? (
              <button onClick={() => setItems([...items, { consumption_type: "MAKAN_BERAT", notes: "" }])} style={{ width: '100%', padding: '0.75rem', background: 'none', border: 'none', color: '#0077e6', fontSize: '0.75rem', fontWeight: 'bold', cursor: 'pointer' }}>+ Tambah Jenis Konsumsi</button>
            ) : (
              <div style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.7rem', color: '#94a3b8' }}><AlertTriangle size={12} /> Tambah item hanya tersedia untuk durasi {">"} 5 jam</div>
            )}
          </section>
        </div>

        {/* KOLOM KANAN: JABATAN & SUBMIT */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <section style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>JABATAN TERTINGGI</label>
            <select value={participantType} onChange={(e) => setParticipantType(e.target.value)} style={{ width: '100%', padding: '0.6rem', marginTop: '0.4rem', marginBottom: '1rem' }}>
              <option value="MAHASISWA">MAHASISWA</option>
              <option value="DOSEN">DOSEN</option>
              <option value="TAMU">TAMU</option>
              <option value="PIMPINAN">PIMPINAN</option>
            </select>
            
            <label style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>JUMLAH PAX</label>
            <input type="number" value={totalPax} onChange={(e) => setTotalPax(Number(e.target.value))} style={{ width: '100%', padding: '0.6rem', marginTop: '0.4rem', fontSize: '1.2rem', fontWeight: 'bold' }} />
            <div style={{ marginTop: '0.5rem', padding: '0.5rem', backgroundColor: '#f0f9ff', borderRadius: '0.3rem', textAlign: 'center', fontSize: '0.75rem', color: '#0077e6' }}>
               Total pesanan: <strong>{totalPax} porsi</strong>
            </div>
          </section>

          <button 
            onClick={handleSubmit} 
            disabled={isLoading || !eventDate || !eventName || totalPax <= 0}
            style={{ 
              width: '100%', padding: '1rem', 
              backgroundColor: isLoading ? '#94a3b8' : '#0077e6', 
              color: 'white', border: 'none', borderRadius: '0.5rem', 
              fontWeight: 'bold', cursor: isLoading ? 'not-allowed' : 'pointer' 
            }}
          >
            {isLoading ? "SENDING..." : "SUBMIT REQUEST"}
          </button>
        </div>
      </div>

      {/* --- LOG STATUS: HANYA MUNCUL SETELAH SUBMIT --- */}
      {submittedData && (
        <section style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.75rem', border: '2px solid #0077e6', animation: 'fadeIn 0.5s' }}>
          <h3 style={{ fontSize: '0.85rem', fontWeight: 'bold', marginBottom: '1rem', color: '#0c4a6e', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCircle size={18} color="#0077e6" /> LOG STATUS: {submittedData.request_code}
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
            <div style={{ padding: '0.75rem', borderRadius: '0.5rem', border: '1px solid #0077e6', backgroundColor: '#f0f9ff' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                <Send size={14} color="#0077e6" />
                <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#0077e6' }}>REQUESTED</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 'bold' }}>Meredita Susanty</p>
              <p style={{ margin: 0, fontSize: '0.7rem', color: '#64748b' }}>{new Date().toLocaleString('id-ID')}</p>
            </div>
            <div style={{ padding: '0.75rem', borderRadius: '0.5rem', border: '1px dashed #cbd5e1', opacity: 0.5 }}>
              <Utensils size={14} /> <span style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>ORDERED</span>
            </div>
            <div style={{ padding: '0.75rem', borderRadius: '0.5rem', border: '1px dashed #cbd5e1', opacity: 0.5 }}>
              <Package size={14} /> <span style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>READY</span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}