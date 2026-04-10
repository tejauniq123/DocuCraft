import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BookOpen, Download, FileText, Loader2, ArrowRight, Sparkles, LogIn, LogOut, History, X } from 'lucide-react';
import Markdown from 'react-markdown';
import { generateDocument } from './api';
import { exportDocx } from './utils/exportDocx';
import { auth, db } from './firebase';
import { signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { collection, addDoc, query, where, orderBy, onSnapshot, doc, setDoc } from 'firebase/firestore';

type AppState = 'input' | 'loading' | 'preview';

interface DocumentHistory {
  id: string;
  userId: string;
  topic: string;
  content: string;
  createdAt: string;
}

export default function App() {
  const [appState, setAppState] = useState<AppState>('input');
  const [topic, setTopic] = useState('');
  const [generatedContent, setGeneratedContent] = useState('');
  const [loadingText, setLoadingText] = useState('Researching core concepts...');
  const [user, setUser] = useState<User | null>(null);
  const [history, setHistory] = useState<DocumentHistory[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Ensure user document exists
        try {
          await setDoc(doc(db, 'users', currentUser.uid), {
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName,
            createdAt: new Date().toISOString()
          }, { merge: true });
        } catch (e) {
          console.error("Error creating user doc:", e);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setHistory([]);
      return;
    }

    const q = query(
      collection(db, 'documents'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as DocumentHistory[];
      setHistory(docs);
    }, (error) => {
      console.error("Error fetching history:", error);
    });

    return () => unsubscribe();
  }, [user]);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setShowHistory(false);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const loadingMessages = [
    "Researching core concepts...",
    "Structuring chapters...",
    "Writing end-to-end guide...",
    "Formatting markdown...",
    "Finalizing master document..."
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (appState === 'loading') {
      let i = 0;
      interval = setInterval(() => {
        i = (i + 1) % loadingMessages.length;
        setLoadingText(loadingMessages[i]);
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [appState]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;

    setAppState('loading');
    setGeneratedContent('');

    try {
      const content = await generateDocument(topic);
      setGeneratedContent(content);
      setAppState('preview');

      if (user) {
        try {
          const docRef = doc(collection(db, 'documents'));
          await setDoc(docRef, {
            id: docRef.id,
            userId: user.uid,
            topic: topic,
            content: content,
            createdAt: new Date().toISOString()
          });
        } catch (e) {
          console.error("Error saving document to history:", e);
        }
      }
    } catch (error) {
      console.error("Failed to generate document:", error);
      alert("Failed to generate document. Please try again.");
      setAppState('input');
    }
  };

  const handleDownload = async () => {
    if (!generatedContent) return;
    await exportDocx(generatedContent, topic);
  };

  const resetApp = () => {
    setAppState('input');
    setTopic('');
    setGeneratedContent('');
  };

  const loadFromHistory = (doc: DocumentHistory) => {
    setTopic(doc.topic);
    setGeneratedContent(doc.content);
    setAppState('preview');
    setShowHistory(false);
  };

  return (
    <div className="min-h-screen bg-[#F9F9F6] text-[#1A1A1A] font-sans selection:bg-[#D97757] selection:text-white flex flex-col">
      {/* Header */}
      <header className="p-6 md:px-12 flex items-center justify-between border-b border-[#E5E5DF]/50 bg-[#F9F9F6]/80 backdrop-blur-sm sticky top-0 z-10">
        <div 
          className="flex items-center gap-2 cursor-pointer group"
          onClick={resetApp}
        >
          <div className="bg-[#1A1A1A] text-[#F9F9F6] p-2 rounded-sm group-hover:bg-[#D97757] transition-colors duration-300">
            <BookOpen size={20} />
          </div>
          <span className="font-serif font-bold text-xl tracking-tight hidden sm:inline">DocuCraft</span>
        </div>
        
        <div className="flex items-center gap-3">
          {appState === 'preview' && (
            <button
              onClick={handleDownload}
              className="flex items-center gap-2 bg-[#D97757] hover:bg-[#c26547] text-white px-4 py-2 rounded-sm font-medium transition-all duration-300 shadow-sm hover:shadow-md active:scale-95 text-sm"
            >
              <Download size={16} />
              <span className="hidden sm:inline">Download (.docx)</span>
              <span className="sm:hidden">Download</span>
            </button>
          )}

          {user ? (
            <>
              <button
                onClick={() => setShowHistory(true)}
                className="flex items-center gap-2 bg-white border border-[#E5E5DF] hover:border-[#1A1A1A]/30 text-[#1A1A1A] px-4 py-2 rounded-sm font-medium transition-all duration-300 shadow-sm text-sm"
              >
                <History size={16} />
                <span className="hidden sm:inline">History</span>
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 bg-transparent hover:bg-[#E5E5DF]/50 text-[#1A1A1A]/70 hover:text-[#1A1A1A] px-3 py-2 rounded-sm font-medium transition-all duration-300 text-sm"
                title="Sign Out"
              >
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <button
              onClick={handleLogin}
              className="flex items-center gap-2 bg-white border border-[#E5E5DF] hover:border-[#1A1A1A]/30 text-[#1A1A1A] px-4 py-2 rounded-sm font-medium transition-all duration-300 shadow-sm text-sm"
            >
              <LogIn size={16} />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col relative overflow-hidden">
        <AnimatePresence mode="wait">
          
          {/* INPUT STATE */}
          {appState === 'input' && (
            <motion.div
              key="input"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="flex-1 flex flex-col items-center justify-center p-6 max-w-3xl mx-auto w-full"
            >
              <div className="w-full space-y-8">
                <div className="space-y-4 text-center">
                  <h1 className="font-serif text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight text-[#1A1A1A] leading-[1.1]">
                    What do you want to master today?
                  </h1>
                  <p className="text-lg md:text-xl text-[#1A1A1A]/60 max-w-2xl mx-auto font-light">
                    Enter any topic, and we'll craft a comprehensive, end-to-end master document for you.
                  </p>
                </div>

                <form onSubmit={handleGenerate} className="relative mt-12 group">
                  <div className="absolute -inset-1 bg-gradient-to-r from-[#D97757]/20 to-[#78866B]/20 rounded-lg blur opacity-0 group-hover:opacity-100 transition duration-1000 group-hover:duration-200"></div>
                  <div className="relative flex flex-col sm:flex-row gap-3 bg-white p-3 rounded-md shadow-sm border border-[#E5E5DF] focus-within:border-[#1A1A1A]/30 focus-within:shadow-md transition-all duration-300">
                    <div className="flex-1 flex items-center px-3">
                      <Sparkles className="text-[#D97757] mr-3 shrink-0" size={24} />
                      <input
                        type="text"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="e.g., Advanced Python, French Revolution, Quantum Computing..."
                        className="w-full bg-transparent text-xl md:text-2xl outline-none placeholder:text-[#1A1A1A]/30 font-serif"
                        autoFocus
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={!topic.trim()}
                      className="bg-[#1A1A1A] hover:bg-[#333333] disabled:bg-[#1A1A1A]/50 disabled:cursor-not-allowed text-[#F9F9F6] px-8 py-4 rounded-sm font-medium flex items-center justify-center gap-2 transition-all duration-300 shrink-0"
                    >
                      <span>Generate</span>
                      <ArrowRight size={20} />
                    </button>
                  </div>
                </form>
                
                <div className="flex flex-wrap justify-center gap-3 mt-8 opacity-70">
                  <span className="text-sm uppercase tracking-widest font-semibold text-[#1A1A1A]/50">Try:</span>
                  {['Machine Learning Basics', 'Stoic Philosophy', 'React Server Components'].map((suggestion) => (
                    <button 
                      key={suggestion}
                      type="button"
                      onClick={() => setTopic(suggestion)}
                      className="text-sm border border-[#E5E5DF] rounded-full px-4 py-1 hover:border-[#D97757] hover:text-[#D97757] transition-colors"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* LOADING STATE */}
          {appState === 'loading' && (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col items-center justify-center p-6"
            >
              <div className="relative flex flex-col items-center">
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 3, ease: "linear" }}
                  className="mb-8 text-[#D97757]"
                >
                  <Loader2 size={48} strokeWidth={1.5} />
                </motion.div>
                
                <div className="h-12 overflow-hidden relative w-full max-w-md text-center">
                  <AnimatePresence mode="popLayout">
                    <motion.p
                      key={loadingText}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      transition={{ duration: 0.5 }}
                      className="font-serif text-2xl text-[#1A1A1A]/80 absolute inset-0"
                    >
                      {loadingText}
                    </motion.p>
                  </AnimatePresence>
                </div>
                
                <p className="mt-6 text-sm text-[#1A1A1A]/40 uppercase tracking-widest font-medium">
                  Crafting your bespoke document
                </p>
              </div>
            </motion.div>
          )}

          {/* PREVIEW STATE */}
          {appState === 'preview' && (
            <motion.div
              key="preview"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="flex-1 w-full max-w-4xl mx-auto p-6 md:p-12 pb-24"
            >
              <div className="bg-white border border-[#E5E5DF] rounded-sm shadow-sm p-8 md:p-16 relative">
                {/* Decorative elements */}
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#D97757] to-[#78866B]"></div>
                <div className="absolute top-8 right-8 text-[#1A1A1A]/10">
                  <FileText size={120} strokeWidth={0.5} />
                </div>
                
                <div className="relative z-10 markdown-body">
                  <Markdown>{generatedContent}</Markdown>
                </div>
              </div>
            </motion.div>
          )}

        </AnimatePresence>

        {/* History Sidebar */}
        <AnimatePresence>
          {showHistory && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowHistory(false)}
                className="fixed inset-0 bg-[#1A1A1A]/20 backdrop-blur-sm z-40"
              />
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-2xl z-50 flex flex-col border-l border-[#E5E5DF]"
              >
                <div className="p-6 border-b border-[#E5E5DF] flex items-center justify-between bg-[#F9F9F6]">
                  <h2 className="font-serif text-2xl font-bold flex items-center gap-2">
                    <History size={24} className="text-[#D97757]" />
                    Your Library
                  </h2>
                  <button 
                    onClick={() => setShowHistory(false)}
                    className="p-2 hover:bg-[#E5E5DF] rounded-full transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6">
                  {history.length === 0 ? (
                    <div className="text-center text-[#1A1A1A]/50 mt-12">
                      <BookOpen size={48} className="mx-auto mb-4 opacity-20" />
                      <p>No documents generated yet.</p>
                      <p className="text-sm mt-2">Your master documents will appear here.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {history.map((doc) => (
                        <div 
                          key={doc.id}
                          onClick={() => loadFromHistory(doc)}
                          className="p-4 border border-[#E5E5DF] rounded-md hover:border-[#D97757] hover:shadow-md cursor-pointer transition-all group bg-white"
                        >
                          <h3 className="font-serif font-bold text-lg mb-1 group-hover:text-[#D97757] transition-colors line-clamp-2">
                            {doc.topic}
                          </h3>
                          <p className="text-xs text-[#1A1A1A]/50 font-medium">
                            {new Date(doc.createdAt).toLocaleDateString(undefined, { 
                              year: 'numeric', month: 'short', day: 'numeric',
                              hour: '2-digit', minute: '2-digit'
                            })}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="py-6 text-center text-sm text-[#1A1A1A]/40 font-medium tracking-wide border-t border-[#E5E5DF]/30">
        &copy; {new Date().getFullYear()} SaiTeja Addepalli - DocuCraft
      </footer>
    </div>
  );
}
