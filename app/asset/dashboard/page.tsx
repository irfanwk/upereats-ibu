"use client";

import React, { useState, useEffect } from 'react';

export default function AssetDashboard() {
  const [requests, setRequests] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [user, setUser] = useState<any>(null);

  // State Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // State Form Realisasi (Modal - Tetap sesuai permintaan Anda)
  const [vendorId, setVendorId] = useState(0);
  const [purchaseDate, setPurchaseDate] = useState('');
  const [items, setItems] = useState([{ menu: '', qty: 0, price: 0, total: 0 }]);
  const [currentStatus, setCurrentStatus] = useState('');
  const [vendors, setVendors] = useState([]);

  const fetchRequests = async () => {
    try {
      const res = await fetch(`http://localhost:8080/api/asset/requests?status=PENDING,ORDERED,READY&t=${new Date().getTime()}`);
      const response = await res.json();
      const data = Array.isArray(response) ? response : response.data || [];
      
      // Sorting berdasarkan tanggal event (ASC)
      const sorted = data.sort((a: any, b: any) => 
        new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
      );
      setRequests(sorted);
    } catch (err) {
      console.error("Fetch Error:", err);
    }
  };

  const fetchVendors = async () => {
    try {
      const res = await fetch('http://localhost:8080/api/vendors');
      const data = await res.json();
      setVendors(data);
    } catch (err) {
      console.error("Fetch Vendors Error:", err);
    }
  };

  useEffect(() => { 
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      const parsedUser = JSON.parse(savedUser);
      console.log("Dashboard check - User role:", parsedUser.role);
      if (parsedUser.role && parsedUser.role.toLowerCase() === "asset") {
        setUser(parsedUser);
      } else {
        alert("Akses ditolak. Hanya untuk role Asset.");
        window.location.href = "/login";
      }
    } else {
      window.location.href = "/login";
    }
  }, []);

  useEffect(() => { 
    if (user) {
      fetchRequests(); 
      fetchVendors();
    }
  }, [user]);

  // Logika Pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentRequests = requests.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(requests.length / itemsPerPage);

  const handleEditClick = (req: any) => {
    setSelectedRequest(req);
    setCurrentStatus(req.status);
    setVendorId(0); 
    setPurchaseDate('');
    setItems([{ menu: '', qty: 0, price: 0, total: 0 }]);
    setIsModalOpen(true);
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    const newItems = [...items];
    (newItems[index] as any)[field] = value;
    if (field === 'qty' || field === 'price') {
      newItems[index].total = (newItems[index].qty || 0) * (newItems[index].price || 0);
    }
    setItems(newItems);
  };

  const grandTotal = items.reduce((sum, item) => sum + (item.total || 0), 0);

  const handleSaveRealisasi = async () => {
    let url = 'http://localhost:8080/api/asset/update-status';
    let payload: any = {
      id: selectedRequest.id,
      status: currentStatus
    };

    if (currentStatus === 'READY') {
      url = 'http://localhost:8080/api/asset/update-full';
      payload = {
        request_id: selectedRequest.id,
        status: currentStatus,
        vendor_id: vendorId,
        purchase_date: purchaseDate,
        grand_total: grandTotal,
        items: items.map(item => ({
          menu_name: item.menu,
          qty: item.qty,
          unit_price: item.price
        })),
        invoice_file: {
          request_id: selectedRequest.id,
          uploaded_by_user_id: 1,
          file_path: "uploads/inv.pdf",
          file_name: "invoice.pdf",
          mime_type: "application/pdf"
        }
      };
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        alert('Perubahan berhasil disimpan!');
        setIsModalOpen(false);
        fetchRequests();
      } else {
        const errorMsg = await res.text();
        alert('Gagal menyimpan: ' + errorMsg);
      }
    } catch (err) {
      alert('Koneksi gagal: ' + err.message);
    }
  };

  return (
    <div className="min-h-screen bg-white flex">
      {/* Sidebar Placeholder */}
      <div className="w-64 bg-slate-900 hidden md:block border-r border-slate-800"></div>

      <main className="flex-1 p-6 lg:p-12">
        <div className="max-w-7xl mx-auto">
          <div className="mb-10">
            <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tighter">Asset Management Dashboard</h1>
            <p className="text-slate-500 text-sm font-medium">Monitoring request berdasarkan institusi requestor dan tanggal event.</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-bold tracking-widest">
                <tr><th className="px-6 py-4">ID</th><th className="px-6 py-4">Event Date</th><th className="px-6 py-4">Event Name</th><th className="px-6 py-4">Institusi Requestor</th><th className="px-6 py-4 text-center">Status</th><th className="px-6 py-4 text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentRequests.map((req: any) => (
                  <tr key={req.id} className="hover:bg-slate-50 transition-colors"><td className="px-6 py-4 font-bold text-blue-600">{req.request_code}</td><td className="px-6 py-4 text-slate-500 font-mono text-xs">{req.event_date}</td><td className="px-6 py-4 font-semibold text-slate-800">{req.event_name}</td><td className="px-6 py-4"><span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded border border-slate-200 uppercase">{req.institution || 'N/A'}</span></td><td className="px-6 py-4 text-center"><span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${req.status === 'READY' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>{req.status}</span></td><td className="px-6 py-4 text-right"><button onClick={() => handleEditClick(req)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button></td></tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-500 font-bold uppercase tracking-tighter">
                Halaman {currentPage} dari {totalPages}
              </span>
              <div className="flex gap-1">
                <button 
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => prev - 1)}
                  className="px-3 py-1 text-[10px] font-black uppercase rounded border bg-white hover:bg-slate-50 transition disabled:opacity-20"
                >
                  Prev
                </button>
                {[...Array(totalPages)].map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentPage(i + 1)}
                    className={`px-3 py-1 text-[10px] font-black rounded border transition ${
                      currentPage === i + 1 ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
                <button 
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(prev => prev + 1)}
                  className="px-3 py-1 text-[10px] font-black uppercase rounded border bg-white hover:bg-slate-50 transition disabled:opacity-20"
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          {/* MODAL EDIT (STRUKTUR TETAP SAMA) */}
          {isModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
              <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden border border-slate-100">
                <div className="p-6 border-b flex justify-between items-center bg-white">
                  <div>
                    <h2 className="text-xl font-bold text-slate-800">Edit Request: {selectedRequest?.request_code}</h2>
                    <p className="text-xs text-slate-400 italic mb-2">Requestor: {selectedRequest?.institution || 'General'} | Event Date: {selectedRequest?.event_date}</p>
                    <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded border uppercase tracking-wider">
                      {selectedRequest?.consumption_types?.replace(/_/g, ' ') || '-'} • {selectedRequest?.total_pax || 0} PORSI
                    </span>
                  </div>
                  <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-2xl">&times;</button>
                </div>

                <div className="p-8 max-h-[70vh] overflow-y-auto">
                  {/* Status, Vendor, Items, Total, dan Upload tetap berada di sini sesuai permintaan sebelumnya */}
                  <div className="mb-8 p-4 bg-blue-50 rounded-xl border border-blue-100 text-slate-900">
                    <label className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-3 block">Ubah Status Request</label>
                    <div className="flex gap-4">
                      {['PENDING', 'ORDERED', 'READY'].map((s) => (
                        <label key={s} className="flex items-center gap-2 cursor-pointer bg-white px-4 py-2 rounded-lg border hover:border-blue-400 transition shadow-sm">
                          <input type="radio" name="status" checked={currentStatus === s} onChange={() => setCurrentStatus(s)} />
                          <span className="text-xs font-bold">{s}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Form input vendor dan belanja di bawahnya... */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 text-slate-900">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Nama Vendor</label>
                      <select className="w-full bg-slate-50 border-none rounded-xl p-3 focus:ring-2 focus:ring-blue-500 outline-none transition" value={vendorId} onChange={(e) => setVendorId(parseInt(e.target.value))}>
                        <option value={0}>Pilih Vendor</option>
                        {vendors.map((vendor: any) => (
                          <option key={vendor.id} value={vendor.id}>{vendor.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block">Tanggal Transaksi</label>
                      <input type="date" className="w-full bg-slate-50 border-none rounded-xl p-3 focus:ring-2 focus:ring-blue-500 outline-none transition" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
                    </div>
                  </div>

                  {/* Rincian Menu */}
                  <div className="mb-6 text-slate-900">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 block">Rincian Belanja</label>
                    <div className="space-y-3">
                      {items.map((item, index) => (
                        <div key={index} className="flex gap-4 items-center bg-slate-50 p-3 rounded-xl shadow-sm">
                          <input className="flex-1 bg-transparent border-none text-sm focus:ring-0" placeholder="Menu" value={item.menu} onChange={(e) => handleItemChange(index, 'menu', e.target.value)} />
                          <input type="number" className="w-16 bg-transparent border-none text-sm text-center focus:ring-0" value={item.qty} onChange={(e) => handleItemChange(index, 'qty', parseInt(e.target.value) || 0)} />
                          <input type="number" className="w-32 bg-transparent border-none text-sm text-right focus:ring-0" value={item.price} onChange={(e) => handleItemChange(index, 'price', parseInt(e.target.value) || 0)} />
                          <span className="w-32 text-right font-bold text-sm text-slate-700">Rp {item.total.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                    <button onClick={() => setItems([...items, { menu: '', qty: 0, price: 0, total: 0 }])} className="mt-4 text-xs font-bold text-blue-600 hover:underline">+ Tambah Item</button>
                  </div>

                  {/* Grand Total */}
                  <div className="flex justify-between items-center p-5 bg-slate-900 rounded-2xl text-white mb-8">
                    <span className="font-bold text-xs uppercase opacity-60 tracking-widest">Total Belanja</span>
                    <span className="text-2xl font-black text-blue-400">Rp {grandTotal.toLocaleString()}</span>
                  </div>
                </div>

                <div className="p-6 bg-slate-50 border-t flex justify-end gap-3">
                  <button onClick={() => setIsModalOpen(false)} className="px-6 py-2 text-sm font-bold text-slate-400">BATAL</button>
                  <button onClick={handleSaveRealisasi} className="px-10 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-black shadow-lg shadow-blue-200 transition">SIMPAN PERUBAHAN</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}