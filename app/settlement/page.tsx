"use client";
import { useState, useEffect } from "react";

export default function SettlementPage() {
  const [requests, setRequests] = useState([]);
  const [user, setUser] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [purchaseDetails, setPurchaseDetails] = useState<any>(null);
  const [documents, setDocuments] = useState<{type: string, files: File[]}[]>([]);
  const [selectedDocType, setSelectedDocType] = useState<string>('INVOICE');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [categories, setCategories] = useState<string[]>(["INVOICE", "KWITANSI", "BUKTI_BAYAR", "FOTO_KEGIATAN", "ABSENSI"]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRequests, setTotalRequests] = useState(0);
  const [otherFees, setOtherFees] = useState<number>(0);

  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      const parsedUser = JSON.parse(savedUser);
      if (parsedUser.role && parsedUser.role.toLowerCase() === "asset") {
        setUser(parsedUser);
      } else {
        alert("Akses ditolak.");
        window.location.href = "/login";
      }
    } else {
      window.location.href = "/login";
    }

    // Fetch document categories
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const res = await fetch('http://localhost:8080/api/document-categories');
      if (res.ok) {
        const data = await res.json();
        setCategories(data);
        if (data.length > 0) {
          setSelectedDocType(data[0]);
        }
      }
    } catch (err) {
      console.error("Fetch categories error:", err);
    }
  };

  const fetchRequests = async (page: number = 1) => {
    try {
      const res = await fetch(`http://localhost:8080/api/asset/requests?page=${page}&limit=10&status=WAITING_FOR_SETTLEMENT,SETTLED`);
      const response = await res.json();
      console.log("Fetched data:", response);
      setRequests(response.data || []);
      setTotalRequests(response.total || 0);
      setCurrentPage(response.page || 1);
      setTotalPages(response.totalPages || 1);
    } catch (err) {
      console.error("Fetch Error:", err);
    }
  };

  useEffect(() => {
    if (user) {
      fetchRequests(currentPage);
    }
  }, [user, currentPage]);

  const handleEditClick = (req: any) => {
    setSelectedRequest(req);
    // Fetch purchase details for this request
    fetchPurchaseDetails(req.id);
    setIsModalOpen(true);
  };

  const fetchPurchaseDetails = async (requestId: number) => {
    try {
      // Asumsikan ada API untuk fetch purchase details
      const res = await fetch(`http://localhost:8080/api/purchase-details/${requestId}`);
      if (res.ok) {
        const data = await res.json();
        setPurchaseDetails(data);
        setOtherFees(data.other_fees || 0);
      } else {
        setPurchaseDetails(null);
        setOtherFees(0);
      }
    } catch (err) {
      console.error("Fetch purchase details error:", err);
      setPurchaseDetails(null);
    }
  };

  const handleSubmit = async () => {
    if (!selectedRequest) return;

    const formData = new FormData();
    formData.append('request_id', selectedRequest.id.toString());
    formData.append('other_fees', otherFees.toString());

    // Append all documents
    documents.forEach(doc => {
      doc.files.forEach(file => {
        formData.append(doc.type, file);
      });
    });

    try {
      const res = await fetch('http://localhost:8080/api/settlement/upload', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        alert('Settlement completed successfully!');
        setIsModalOpen(false);
        // Reset
        setDocuments([]);
        setSelectedFiles([]);
        setOtherFees(0);
        // Refresh requests
        fetchRequests(currentPage);
      } else {
        alert('Failed to upload documents');
      }
    } catch (err) {
      console.error('Upload error:', err);
      alert('Error uploading documents');
    }
  };

  const handleAddDocument = () => {
    if (selectedFiles.length === 0) return;

    const existingIndex = documents.findIndex(doc => doc.type === selectedDocType);
    if (existingIndex >= 0) {
      // Add to existing type
      const updatedDocs = [...documents];
      updatedDocs[existingIndex].files = [...updatedDocs[existingIndex].files, ...selectedFiles];
      setDocuments(updatedDocs);
    } else {
      // Add new type
      setDocuments([...documents, { type: selectedDocType, files: [...selectedFiles] }]);
    }

    // Reset selection
    setSelectedFiles([]);
  };

  const handleRemoveDocument = (type: string, fileIndex: number) => {
    const updatedDocs = documents.map(doc => {
      if (doc.type === type) {
        return { ...doc, files: doc.files.filter((_, idx) => idx !== fileIndex) };
      }
      return doc;
    }).filter(doc => doc.files.length > 0);
    setDocuments(updatedDocs);
  };

  if (!user) return <div>Loading...</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Settlement Requests</h1>
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-bold tracking-widest">
            <tr><th className="px-6 py-4">ID</th><th className="px-6 py-4">Event Date</th><th className="px-6 py-4">Event Name</th><th className="px-6 py-4">Institution</th><th className="px-6 py-4 text-center">Status</th><th className="px-6 py-4 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {requests.map((req: any) => (
              <tr key={req.id} className="hover:bg-slate-50 transition-colors"><td className="px-6 py-4 font-bold text-blue-600">{req.request_code}</td><td className="px-6 py-4 text-slate-500 font-mono text-xs">{req.event_date}</td><td className="px-6 py-4 font-semibold text-slate-800">{req.event_name}</td><td className="px-6 py-4"><span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded border border-slate-200 uppercase">{req.institution || 'N/A'}</span></td><td className="px-6 py-4 text-center"><span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${req.status === 'SETTLED' ? 'bg-green-50 text-green-700 border-green-200' : req.status === 'WAITING_FOR_SETTLEMENT' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>{req.status.replace(/_/g, ' ')}</span></td><td className="px-6 py-4 text-right"><button onClick={() => handleEditClick(req)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button></td></tr>
            ))}
          </tbody>
        </table>
        {requests.length === 0 && (
          <div className="p-8 text-center text-slate-500">
            Tidak ada request untuk diselesaikan.
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <div className="text-sm text-slate-500">
            Showing {((currentPage - 1) * 10) + 1} to {Math.min(currentPage * 10, totalRequests)} of {totalRequests} requests
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 text-sm border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span className="text-sm text-slate-600">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1 text-sm border border-slate-300 rounded hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Modal Edit Settlement */}
      {isModalOpen && selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b flex justify-between items-center bg-white">
              <div>
                <h2 className="text-xl font-bold text-slate-800">Settlement: {selectedRequest.request_code}</h2>
                <p className="text-xs text-slate-400 italic">Event: {selectedRequest.event_name} | Date: {selectedRequest.event_date}</p>
              </div>
              <button onClick={() => {
                setIsModalOpen(false);
                setDocuments([]);
                setSelectedFiles([]);
                setPurchaseDetails(null);
                setOtherFees(0);
              }} className="text-slate-400 hover:text-slate-600 text-2xl">&times;</button>
            </div>

            <div className="p-8">
              {/* Detail Purchase */}
              <div className="mb-8">
                <h3 className="text-lg font-semibold mb-4">Detail Purchase</h3>
                {purchaseDetails ? (
                  <div className="bg-slate-50 p-4 rounded-lg">
                    <p><strong>Vendor:</strong> {purchaseDetails.purchase_detail?.vendor_id || 'N/A'}</p>
                    <p><strong>Date:</strong> {purchaseDetails.purchase_detail?.purchase_date || 'N/A'}</p>
                    <p><strong>Total:</strong> Rp {purchaseDetails.purchase_detail?.grand_total?.toLocaleString() || '0'}</p>
                    {/* List items */}
                    <div className="mt-4">
                      <h4 className="font-medium">Items:</h4>
                      <ul className="list-disc list-inside">
                        {purchaseDetails.items?.map((item: any, idx: number) => (
                          <li key={idx}>{item.menu_name} - Qty: {item.qty} - Price: Rp {item.unit_price?.toLocaleString()}</li>
                        )) || <li>No items</li>}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500">No purchase details found.</p>
                )}

                {/* Tampilkan semua dokumen terkait yang sudah pernah diupload */}
                {purchaseDetails?.documents && purchaseDetails.documents.length > 0 && (
                  <div className="mt-6">
                    <h4 className="font-medium mb-2">Previously Uploaded Documents:</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {purchaseDetails.documents.map((doc: any, docIdx: number) => (
                        <div key={docIdx} className="bg-green-50 border border-green-200 rounded-lg p-3 flex flex-col justify-between">
                          <div>
                            <span className="font-bold text-green-800 text-xs uppercase tracking-wider">{doc.category.replace('_', ' ')}</span>
                            <p className="text-sm text-green-700 mt-1 truncate" title={doc.file_name}>{doc.file_name}</p>
                          </div>
                          <span className="text-[10px] font-bold text-green-600 mt-2 bg-green-100 w-fit px-2 py-0.5 rounded">ALREADY UPLOADED</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Other Fees Input */}
                {selectedRequest.status !== 'SETTLED' && (
                  <div className="mt-6 bg-slate-50 p-4 rounded-lg border border-slate-100">
                    <label className="block text-sm font-medium mb-2 text-slate-800">Other Fees (Biaya Lain-lain)</label>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 font-medium">Rp</span>
                      <input 
                        type="number" 
                        value={otherFees} 
                        onChange={(e) => setOtherFees(Number(e.target.value) || 0)} 
                        className="w-full p-2 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 outline-none"
                        placeholder="0"
                      />
                    </div>
                    <p className="text-xs text-slate-400 mt-1">Masukkan biaya tambahan jika ada (misal: ongkir, parkir, tip, dsb).</p>
                  </div>
                )}
                {selectedRequest.status === 'SETTLED' && otherFees > 0 && (
                  <div className="mt-4 p-4 bg-slate-50 rounded-lg">
                    <p><strong>Other Fees:</strong> Rp {otherFees.toLocaleString('id-ID')}</p>
                  </div>
                )}
              </div>

              {/* Upload Documents */}
              <div className="space-y-6">
                <h3 className="text-lg font-semibold">Upload Documents</h3>

                {/* Add Document Section */}
                <div className="bg-slate-50 p-4 rounded-lg">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Document Type</label>
                      <select
                        value={selectedDocType}
                        onChange={(e) => setSelectedDocType(e.target.value)}
                        className="w-full p-2 border border-slate-300 rounded"
                      >
                        {categories.map(cat => {
                          const labels: {[key: string]: string} = {
                            "INVOICE": "Invoice",
                            "KWITANSI": "Kwitansi",
                            "BUKTI_BAYAR": "Bukti Bayar",
                            "FOTO_KEGIATAN": "Foto Kegiatan",
                            "ABSENSI": "Absensi"
                          };
                          return (
                            <option key={cat} value={cat}>{labels[cat] || cat}</option>
                          );
                        })}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Select Files</label>
                      <input
                        type="file"
                        multiple
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
                        className="w-full p-2 border border-slate-300 rounded"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        onClick={handleAddDocument}
                        disabled={selectedFiles.length === 0}
                        className="w-full px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-slate-400 text-white rounded text-sm font-medium"
                      >
                        Add Document
                      </button>
                    </div>
                  </div>
                  {selectedFiles.length > 0 && (
                    <p className="text-xs text-slate-500">{selectedFiles.length} file(s) selected for {selectedDocType}</p>
                  )}
                </div>

                {/* Selected Documents List */}
                {documents.length > 0 && (
                  <div>
                    <h4 className="font-medium mb-2">Selected Documents:</h4>
                    <div className="space-y-2">
                      {documents.map((doc, docIdx) => (
                        <div key={docIdx} className="bg-white border border-slate-200 rounded p-3">
                          <div className="flex justify-between items-center mb-2">
                            <span className="font-medium capitalize">{doc.type}</span>
                            <span className="text-xs text-slate-500">{doc.files.length} file(s)</span>
                          </div>
                          <ul className="text-sm text-slate-600">
                            {doc.files.map((file, fileIdx) => (
                              <li key={fileIdx} className="flex justify-between items-center">
                                <span>{file.name}</span>
                                <button
                                  onClick={() => handleRemoveDocument(doc.type, fileIdx)}
                                  className="text-red-500 hover:text-red-700 text-xs"
                                >
                                  Remove
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-8 flex justify-end gap-3">
                <button onClick={() => {
                  setIsModalOpen(false);
                  setDocuments([]);
                  setSelectedFiles([]);
                  setPurchaseDetails(null);
                  setOtherFees(0);
                }} className="px-6 py-2 text-sm font-bold text-slate-400">BATAL</button>
                <button onClick={handleSubmit} className="px-10 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-black shadow-lg shadow-blue-200 transition">SIMPAN</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}