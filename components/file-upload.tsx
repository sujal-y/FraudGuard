'use client';

import { useState, useCallback } from 'react';
import { Upload, FileText, AlertCircle, FileSpreadsheet } from 'lucide-react';
import Papa from 'papaparse';
import { Transaction } from '@/lib/types';

interface FileUploadProps {
  onDataLoaded: (data: Transaction[]) => void;
}

export default function FileUpload({ onDataLoaded }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFile = useCallback((file: File) => {
    setError(null);
    setLoading(true);

    if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
      setError('Please upload a valid CSV file.');
      setLoading(false);
      return;
    }

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        try {
          const data = results.data as any[];
          // Validate structure
          if (!data[0] || !('transaction_id' in data[0]) || !('sender_id' in data[0])) {
            throw new Error('Invalid CSV format. Required columns: transaction_id, sender_id, receiver_id, amount, timestamp');
          }
          
          const transactions: Transaction[] = data.map((row: any) => ({
            transaction_id: row.transaction_id,
            sender_id: row.sender_id,
            receiver_id: row.receiver_id,
            amount: parseFloat(row.amount),
            timestamp: row.timestamp,
          }));

          onDataLoaded(transactions);
        } catch (err: any) {
          setError(err.message || 'Failed to parse CSV');
        } finally {
          setLoading(false);
        }
      },
      error: (err) => {
        setError(err.message);
        setLoading(false);
      }
    });
  }, [onDataLoaded]);

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto mb-12">
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`
          group relative border border-dashed rounded-2xl p-12 text-center transition-all duration-300
          ${isDragging 
            ? 'border-blue-500 bg-blue-500/5 scale-[1.02]' 
            : 'border-zinc-800 hover:border-zinc-600 bg-zinc-900/30'}
        `}
      >
        <input
          type="file"
          accept=".csv"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
        />
        
        <div className="flex flex-col items-center justify-center space-y-6 pointer-events-none">
          <div className={`
            p-5 rounded-2xl bg-gradient-to-br from-zinc-800 to-zinc-900 shadow-xl border border-white/5
            group-hover:scale-110 transition-transform duration-300
          `}>
            {loading ? (
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
            ) : (
              <Upload className="w-8 h-8 text-zinc-400 group-hover:text-white transition-colors" />
            )}
          </div>
          <div className="space-y-2">
            <p className="text-xl font-medium text-white">
              Upload Transaction Data
            </p>
            <p className="text-sm text-zinc-500">
              Drag & drop your CSV or click to browse
            </p>
          </div>
        </div>
      </div>
      
      {error && (
        <div className="flex items-center justify-center text-red-400 text-sm mt-6 bg-red-500/10 border border-red-500/20 px-4 py-3 rounded-lg animate-in fade-in slide-in-from-top-2">
          <AlertCircle className="w-4 h-4 mr-2" />
          {error}
        </div>
      )}

      <div className="text-center mt-6">
        <button 
          onClick={() => {
            const dummyData = `transaction_id,sender_id,receiver_id,amount,timestamp
tx1,A,B,1000,2023-01-01T10:00:00Z
tx2,B,C,1000,2023-01-01T11:00:00Z
tx3,C,A,1000,2023-01-01T12:00:00Z
tx4,X,S1,500,2023-01-02T10:00:00Z
tx5,S1,S2,500,2023-01-02T11:00:00Z
tx6,S2,S3,500,2023-01-02T12:00:00Z
tx7,S3,Y,500,2023-01-02T13:00:00Z
tx8,M1,Hub,100,2023-01-03T10:00:00Z
tx9,M2,Hub,100,2023-01-03T10:05:00Z
tx10,M3,Hub,100,2023-01-03T10:10:00Z
tx11,M4,Hub,100,2023-01-03T10:15:00Z
tx12,M5,Hub,100,2023-01-03T10:20:00Z
tx13,M6,Hub,100,2023-01-03T10:25:00Z
tx14,M7,Hub,100,2023-01-03T10:30:00Z
tx15,M8,Hub,100,2023-01-03T10:35:00Z
tx16,M9,Hub,100,2023-01-03T10:40:00Z
tx17,M10,Hub,100,2023-01-03T10:45:00Z`;
            const file = new File([dummyData], "example_fraud.csv", { type: "text/csv" });
            handleFile(file);
          }}
          className="inline-flex items-center text-xs font-mono text-zinc-500 hover:text-white transition-colors border-b border-zinc-800 hover:border-white pb-0.5"
        >
          <FileSpreadsheet className="w-3 h-3 mr-2" />
          LOAD SYNTHETIC DATASET
        </button>
      </div>
    </div>
  );
}
