import React, { useCallback, useState } from 'react';
import { UploadedFile, ContextFolder } from '../types';
import { Button } from './Button';

interface ContextManagerProps {
  folders: ContextFolder[];
  setFolders: React.Dispatch<React.SetStateAction<ContextFolder[]>>;
  activeFolderId: string;
  setActiveFolderId: (id: string) => void;
}

export const ContextManager: React.FC<ContextManagerProps> = ({ 
  folders, 
  setFolders, 
  activeFolderId, 
  setActiveFolderId 
}) => {
  const [newFolderName, setNewFolderName] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const activeFolder = folders.find(f => f.id === activeFolderId) || folders[0];
  
  const processFile = (file: File): Promise<UploadedFile> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        resolve({
          name: file.name,
          type: file.type || 'text/plain', // Default to text if unknown
          data: e.target?.result as string
        });
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = event.target.files;
    if (!rawFiles) return;

    // Check if we are uploading a directory (webkitRelativePath exists and has slashes)
    const filesArray: File[] = Array.from(rawFiles);
    
    // Group files by parent folder if relative path exists
    const folderGroups: Record<string, File[]> = {};
    const directFiles: File[] = [];

    for (const file of filesArray) {
        // Supported types: PDF, Images, Text, CSV
        const validTypes = ['application/pdf', 'image/', 'text/', 'application/vnd.ms-excel'];
        const isExtValid = /\.(pdf|jpg|jpeg|png|webp|txt|csv|md)$/i.test(file.name);
        
        if (!isExtValid && !validTypes.some(t => file.type.startsWith(t))) continue;

        const path = (file as any).webkitRelativePath; // e.g. "Project/Chapter1/file.pdf"
        if (path) {
            const parts = path.split('/');
            // 0 is Parent, 1 is Subfolder (Subject), 2 is File
            // If parts.length > 2, we use the immediate parent folder name as the Topic
            if (parts.length >= 2) {
                // Use the folder name containing the file as the Group
                const folderName = parts[parts.length - 2]; 
                if (!folderGroups[folderName]) folderGroups[folderName] = [];
                folderGroups[folderName].push(file);
            } else {
                // Root file
                directFiles.push(file);
            }
        } else {
            directFiles.push(file);
        }
    }

    // Process Direct Files (Add to current active folder)
    if (directFiles.length > 0) {
        const processed = await Promise.all(directFiles.map(processFile));
        setFolders(prev => prev.map(f => {
            if (f.id === activeFolderId) {
                return { ...f, files: [...f.files, ...processed] };
            }
            return f;
        }));
    }

    // Process Groups (Create new folders)
    if (Object.keys(folderGroups).length > 0) {
        const newFoldersList: ContextFolder[] = [];
        
        for (const [folderName, grpFiles] of Object.entries(folderGroups)) {
             const processed = await Promise.all(grpFiles.map(processFile));
             // Check if folder exists
             const existingIdx = folders.findIndex(f => f.name === folderName);
             if (existingIdx >= 0) {
                 // Update existing
                 setFolders(prev => prev.map(f => {
                     if (f.name === folderName) return { ...f, files: [...f.files, ...processed] };
                     return f;
                 }));
             } else {
                 // Create new
                 newFoldersList.push({
                     id: Date.now().toString() + Math.random().toString(),
                     name: folderName,
                     files: processed
                 });
             }
        }
        
        if (newFoldersList.length > 0) {
            setFolders(prev => [...prev, ...newFoldersList]);
        }
    }

  }, [activeFolderId, folders, setFolders]);

  const removeFile = (index: number) => {
    setFolders(prevFolders => prevFolders.map(folder => {
      if (folder.id === activeFolderId) {
        return {
          ...folder,
          files: folder.files.filter((_, i) => i !== index)
        };
      }
      return folder;
    }));
  };

  const createFolder = () => {
    if (!newFolderName.trim()) return;
    const newId = Date.now().toString();
    setFolders(prev => [...prev, { id: newId, name: newFolderName, files: [] }]);
    setActiveFolderId(newId);
    setNewFolderName('');
    setIsCreating(false);
  };

  const deleteFolder = (id: string) => {
    if (folders.length <= 1) return; // Prevent deleting last folder
    const newFolders = folders.filter(f => f.id !== id);
    setFolders(newFolders);
    if (activeFolderId === id) {
      setActiveFolderId(newFolders[0].id);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-8 animate-fade-in h-full flex flex-col">
      <div className="mb-6">
        <h2 className="text-3xl font-bold text-white mb-2">Study Materials</h2>
        <p className="text-slate-400">Organize your Physics II documents. Upload PDFs, Images, Text, or CSVs.</p>
        <p className="text-xs text-science-500 mt-1">Tip: You can upload a whole project folder. Subfolders will be automatically converted into Topic Categories.</p>
      </div>

      <div className="flex gap-6 h-full min-h-0">
        
        {/* Sidebar: Folder List */}
        <div className="w-1/4 bg-slate-900/50 border border-slate-800 rounded-xl p-4 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-slate-300 text-sm uppercase tracking-wider">Folders</h3>
            <button 
              onClick={() => setIsCreating(true)}
              className="text-science-400 hover:text-science-300 text-xl font-bold"
              title="New Folder"
            >
              +
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2">
            {folders.map(folder => (
              <div 
                key={folder.id}
                onClick={() => setActiveFolderId(folder.id)}
                className={`p-3 rounded-lg cursor-pointer flex justify-between items-center group transition-all ${
                  activeFolderId === folder.id 
                    ? 'bg-science-900/40 border border-science-700/50 text-white' 
                    : 'text-slate-400 hover:bg-slate-800'
                }`}
              >
                <div className="truncate">
                  <div className="font-medium truncate">{folder.name}</div>
                  <div className="text-[10px] opacity-60">{folder.files.length} files</div>
                </div>
                {folders.length > 1 && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); deleteFolder(folder.id); }}
                    className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>

          {isCreating && (
            <div className="mt-4 p-2 bg-slate-800 rounded border border-slate-700 animate-in fade-in slide-in-from-bottom-2">
              <input 
                autoFocus
                type="text" 
                placeholder="Folder Name"
                className="w-full bg-slate-900 text-white text-sm p-2 rounded mb-2 border border-slate-700"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && createFolder()}
              />
              <div className="flex gap-2">
                <Button variant="primary" onClick={createFolder} className="flex-1 py-1 text-xs">Create</Button>
                <Button variant="secondary" onClick={() => setIsCreating(false)} className="flex-1 py-1 text-xs">Cancel</Button>
              </div>
            </div>
          )}
        </div>

        {/* Main: File Area */}
        <div className="flex-1 flex flex-col bg-slate-800/20 border border-slate-800 rounded-xl p-6">
            <div className="flex justify-between items-center mb-6">
               <h3 className="text-xl font-bold text-science-400">{activeFolder.name}</h3>
               <span className="text-xs text-slate-500 bg-slate-900 px-2 py-1 rounded">
                 Active Context
               </span>
            </div>

            <div className="bg-slate-800/50 border border-slate-700 border-dashed rounded-xl p-8 mb-6 text-center transition-colors hover:border-science-500/50 hover:bg-slate-800">
              <div className="flex flex-col items-center justify-center gap-4">
                <label htmlFor="file-upload" className="cursor-pointer group w-full h-full flex flex-col items-center">
                  <div className="w-16 h-16 bg-slate-700 group-hover:bg-science-600 transition-colors rounded-full flex items-center justify-center text-3xl mb-2 mx-auto shadow-lg">
                    📂
                  </div>
                  <span className="text-science-500 font-semibold group-hover:text-science-400 text-lg">
                    Click to upload Project Folder or Files
                  </span>
                  <input 
                    id="file-upload" 
                    type="file" 
                    // @ts-ignore
                    webkitdirectory="" directory=""
                    multiple
                    className="hidden" 
                    onChange={handleFileUpload}
                  />
                  <p className="text-sm text-slate-500 mt-2">
                    Accepts: PDF, Image, TXT, CSV, MD
                  </p>
                  <p className="text-[10px] text-slate-600">For Word/Excel, please save as PDF or CSV first.</p>
                </label>
              </div>
            </div>

            <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 overflow-y-auto content-start">
              {activeFolder.files.map((file, index) => (
                <div key={index} className="bg-slate-900 border border-slate-700 rounded-lg p-4 flex flex-col justify-between group hover:border-science-500/50 transition-colors relative">
                  <div className="flex items-start gap-3 mb-2">
                    <span className="text-2xl">
                        {file.name.endsWith('.pdf') ? '📕' : 
                         file.name.match(/\.(jpg|png|webp)$/i) ? '🖼️' : 
                         file.name.endsWith('.csv') ? '📊' : '📄'}
                    </span>
                    <span className="text-sm text-slate-200 font-medium line-clamp-2 leading-tight break-all">{file.name}</span>
                  </div>
                  <button 
                    onClick={() => removeFile(index)}
                    className="absolute top-2 right-2 text-slate-600 hover:text-red-400 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    ✕
                  </button>
                </div>
              ))}
              {activeFolder.files.length === 0 && (
                <div className="col-span-full text-center py-12 text-slate-600 italic">
                  No files in this folder.
                </div>
              )}
            </div>
        </div>

      </div>
    </div>
  );
};