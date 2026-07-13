"use client";

import { useState, useEffect } from "react";
import { Save, Search, Pencil, X, Calculator, CheckCircle } from "lucide-react";

export default function CashAdvancePage() {
  const [advances, setAdvances] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const today = new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    id: null,
    description: "",
    request_date: today,
    amount_requested: 0,
    status: "open"
  });

  const formatIDR = (amount) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0
    }).format(amount);
  };

  const fetchAdvances = async () => {
    try {
      const res = await fetch("http://localhost:8080/api/cash-advances");
      const data = await res.json();
      setAdvances(data || []);
    } catch (error) {
      console.error("Gagal mengambil data:", error);
    }
  };

  useEffect(() => {
    fetchAdvances();
  }, []);

  // FUNGSI CARI (BERFUNGSI)
  const filteredAdvances = advances.filter(a => 
    a.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // FUNGSI SIMPAN/UPDATE (BERFUNGSI)
  const handleSave = async () => {
    if (!formData.description || formData.amount_requested <= 0) {
      return alert("Deskripsi dan nominal harus valid!");
    }

    try {
      const res = await fetch("http://localhost:8080/api/cash-advances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        alert(formData.id ? "Data berhasil diperbarui!" : "Request berhasil dibuat!");
        setFormData({ id: null, description: "", request_date: today, amount_requested: 0, status: "open" });
        fetchAdvances();
      }
    } catch (error) {
      alert("Koneksi ke server gagal!");
    }
  };

  // FUNGSI EDIT (BERFUNGSI)
  const handleEdit = (a) => {
    setFormData({
      id: a.id,
      description: a.description,
      request_date: a.request_date.split('T')[0],
      amount_requested: a.amount_requested,
      status: a.status
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // FUNGSI HITUNG REALISASI (SETTLEMENT)
  const handleSettle = async (id) => {
    if (!confirm("Hitung realisasi dan tutup Cash Advance ini?")) return;
    
    try {
      const res = await fetch(`http://localhost:8080/api/cash-advances/settle?id=${id}`, {
        method: "POST"
      });
      if (res.ok) {
        alert("Cash Advance berhasil diselesaikan (Closed)!");
        fetchAdvances();
      }
    } catch (error) {
      alert("Gagal melakukan settlement!");
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', padding: '2rem', fontFamily: 'sans-serif' }}>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#0c4a6e' }}>Manajemen Cash Advance</h1>
        <p style={{ fontSize: '0.875rem', color: '#64748b' }}>Kelola dana taktis dan pertanggungjawaban kegiatan.</p>
      </div>

      {/* FORM INPUT */}
      <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', marginBottom: '1.5rem', borderLeft: '4px solid #0077e6' }}>
        <h3 style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#0077e6', marginBottom: '1rem' }}>
          {formData.id ? "MODE EDIT DATA" : "FORM REQUEST BARU"}
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr 1.2fr auto', gap: '1rem', alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', marginBottom: '0.4rem' }}>TGL REQUEST</label>
            <input type="date" value={formData.request_date} onChange={(e) => setFormData({...formData, request_date: e.target.value})} style={{ width: '100%', padding: '0.6rem', border: '1px solid #e2e8f0', borderRadius: '0.4rem' }} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', marginBottom: '0.4rem' }}>DESKRIPSI</label>
            <input type="text" value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} style={{ width: '100%', padding: '0.6rem', border: '1px solid #e2e8f0', borderRadius: '0.4rem' }} placeholder="Tujuan penggunaan dana..." />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b', marginBottom: '0.4rem' }}>NOMINAL (Rp)</label>
            <input type="number" value={formData.amount_requested} onChange={(e) => setFormData({...formData, amount_requested: parseFloat(e.target.value)})} style={{ width: '100%', padding: '0.6rem', border: '1px solid #e2e8f0', borderRadius: '0.4rem' }} />
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {formData.id && (
              <button onClick={() => setFormData({id: null, description: "", request_date: today, amount_requested: 0, status: "open"})} style={{ padding: '0.6rem', backgroundColor: '#f1f5f9', border: 'none', borderRadius: '0.4rem', cursor: 'pointer' }}><X size={18} /></button>
            )}
            <button onClick={handleSave} style={{ backgroundColor: '#0077e6', color: 'white', padding: '0.6rem 1.5rem', borderRadius: '0.4rem', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>
              <Save size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* SEARCH BAR (BERFUNGSI) */}
      <div style={{ backgroundColor: 'white', padding: '0.8rem 1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <Search size={18} style={{ color: '#64748b' }} />
        <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={{ flex: 1, border: 'none', outline: 'none', fontSize: '0.875rem' }} placeholder="Cari deskripsi kegiatan..." />
      </div>

      {/* TABEL */}
      <div style={{ backgroundColor: 'white', borderRadius: '0.75rem', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem', textAlign: 'left' }}>
          <thead style={{ backgroundColor: '#f0f9ff', color: '#0369a1' }}>
            <tr>
              <th style={{ padding: '1rem' }}>Tanggal</th>
              <th style={{ padding: '1rem' }}>Deskripsi</th>
              <th style={{ padding: '1rem' }}>Permintaan</th>
              <th style={{ padding: '1rem' }}>Realisasi</th>
              <th style={{ padding: '1rem', textAlign: 'center' }}>Status</th>
              <th style={{ padding: '1rem', textAlign: 'right' }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {filteredAdvances.map((a) => (
              <tr key={a.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '1rem' }}>{new Date(a.request_date).toLocaleDateString('id-ID')}</td>
                <td style={{ padding: '1rem', fontWeight: '500' }}>{a.description}</td>
                <td style={{ padding: '1rem' }}>{formatIDR(a.amount_requested)}</td>
                <td style={{ padding: '1rem', color: '#166534', fontWeight: 'bold' }}>{formatIDR(a.amount_settled || 0)}</td>
                <td style={{ padding: '1rem', textAlign: 'center' }}>
                  <span style={{ padding: '0.2rem 0.5rem', borderRadius: '1rem', fontSize: '0.7rem', fontWeight: 'bold', backgroundColor: a.status === 'open' ? '#fff7ed' : '#dcfce7', color: a.status === 'open' ? '#9a3412' : '#166534' }}>
                    {a.status.toUpperCase()}
                  </span>
                </td>
                <td style={{ padding: '1rem', textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                    <button onClick={() => handleEdit(a)} title="Edit Data" style={{ background: '#e0f2fe', border: 'none', color: '#0077e6', padding: '0.4rem', borderRadius: '0.3rem', cursor: 'pointer' }}>
                      <Pencil size={14} />
                    </button>
                    {a.status === 'open' && (
                      <button onClick={() => handleSettle(a.id)} title="Hitung & Tutup UMK" style={{ background: '#dcfce7', border: 'none', color: '#166534', padding: '0.4rem', borderRadius: '0.3rem', cursor: 'pointer' }}>
                        <Calculator size={14} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}