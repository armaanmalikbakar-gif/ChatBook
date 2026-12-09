import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { Bell, Camera, ChevronDown, CircleHelp, Image, LogOut, MessageCircle, Moon, Plus, Search, Settings, ShieldCheck, Sun, Users, X, Eye, EyeOff } from 'lucide-react';
import { isFirebaseConfigured } from './lib/firebase';
import { sendTextMessage, subscribeToMessages, type ChatMessage } from './lib/chat';
import { searchPeople, sendFriendRequest, subscribeToIncomingRequests, respondToFriendRequest, type FriendRequest, type PublicProfile, type ConversationSummary, subscribeToConversations } from './lib/social';
import { registerWithEmail, signInWithEmail, signOutCurrentUser, subscribeToAuth, updateCurrentProfile, uploadProfileMedia, getProfileMedia, removeProfileMedia, type ProfileMediaKind } from './lib/auth';
import { loadChatBookSettings, saveChatBookSettings, defaultSettings, type ChatBookSettings } from './lib/settings';
import { subscribeToNotifications, markNotificationRead, type ChatNotification } from './lib/notifications';

type Page = 'chats' | 'friends' | 'profile' | 'settings';

function displayNameFor(user: User): string { return user.displayName || user.email?.split('@')[0] || 'ChatBook user'; }

declare const __CHATBOOK_BUILD__: string;

function UpdateAvailableNotice() {
  const [available, setAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const response = await fetch('/version.json', { cache: 'no-store' });
        if (!response.ok) return;
        const release = await response.json() as { build?: string };
        if (active && release.build && release.build !== __CHATBOOK_BUILD__) {
          setAvailable(true);
          setDismissed(false);
        }
      } catch { /* Offline users can continue using the current session. */ }
    };
    void check();
    const interval = window.setInterval(() => { void check(); }, 60000);
    const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { active = false; window.clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); };
  }, []);
  if (!available || dismissed) return null;
  return <div className="update-notice" role="status">
    <div><b>ChatBook update available</b><span>A newer version is ready. Update to get the latest features and fixes.</span></div>
    <button className="primary" onClick={() => window.location.reload()}>Update now</button>
    <button className="update-later" onClick={() => setDismissed(true)}>Later</button>
  </div>;
}
function friendlyError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';
  if (code.includes('email-already-in-use')) return 'This email already has an account. Try signing in.';
  if (code.includes('invalid-email')) return 'Please enter a valid email address.';
  if (code.includes('weak-password')) return 'Choose a password with at least 6 characters.';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Email or password is incorrect.';
  if (code.includes('too-many-requests')) return 'Too many attempts. Please wait a little and try again.';
  if (code.includes('network-request-failed')) return 'Network problem. Check your internet connection.';
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!isFirebaseConfigured) {
      setError('Firebase app settings are not connected to this preview yet. Add the VITE_FIREBASE_* environment values before using account access.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'register') {
        await registerWithEmail({ name, email, password });
      } else {
        await signInWithEmail({ email, password });
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-shell">
    <section className="auth-card">
      <div className="auth-brand"><span className="auth-logo">C<span>.</span></span><span>CHATBOOK</span></div>
      <div className="auth-intro"><small>YOUR SPACE. YOUR PEOPLE.</small><h1>{mode === 'login' ? 'Welcome back.' : 'Create your space.'}</h1><p>{mode === 'login' ? 'Sign in to continue your conversations.' : 'Set up your account and start connecting.'}</p></div>
      <div className="auth-tabs"><button className={mode === 'login' ? 'chosen' : ''} onClick={() => {setMode('login');setError('');}}>Sign in</button><button className={mode === 'register' ? 'chosen' : ''} onClick={() => {setMode('register');setError('');}}>Create account</button></div>
      <form className="auth-form" onSubmit={submit}>
        {mode === 'register' && <label>Your name<input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your name" maxLength={60} required/></label>}
        <label>Email address<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required/></label>
        <label>Password<span className="password-wrap"><input type={showPassword?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters" minLength={6} required/><button type="button" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff/>:<Eye/>}</button></span></label>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="primary auth-submit" type="submit" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in to ChatBook':'Create account'}</button>
      </form>
      <p className="auth-switch">{mode==='login'?'New to ChatBook?':'Already have an account?'} <button onClick={()=>{setMode(mode==='login'?'register':'login');setError('');}}>{mode==='login'?'Create an account':'Sign in'}</button></p>
      <div className="auth-security"><ShieldCheck/><span>Email and password sign-in. No Google sign-in.</span></div>
    </section>
    <footer className="auth-footer">CHATBOOK <span>MESSAGES · FRIENDS · YOUR PROFILE</span></footer>
  </main></>;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [page,setPage] = useState<Page>('chats');
  const [theme,setTheme] = useState<'dark'|'light'>('dark');
  const [modal,setModal] = useState(false);
  const [menu,setMenu] = useState(false);
  const [search,setSearch] = useState('');
  const [authError,setAuthError] = useState('');
  const [peopleSearch,setPeopleSearch] = useState('');
  const [people,setPeople] = useState<PublicProfile[]>([]);
  const [incomingRequests,setIncomingRequests] = useState<FriendRequest[]>([]);
  const [conversations,setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId,setActiveConversationId] = useState('');
  const [messages,setMessages] = useState<ChatMessage[]>([]);
  const [draft,setDraft] = useState('');
  const [messageBusy,setMessageBusy] = useState(false);
  const [peopleBusy,setPeopleBusy] = useState(false);
  const [socialNotice,setSocialNotice] = useState('');
  const [profileEditor,setProfileEditor] = useState(false);
  const [profileName,setProfileName] = useState('');
  const [profileBusy,setProfileBusy] = useState(false);
  const [profileNotice,setProfileNotice] = useState('');
  const [profilePhoto,setProfilePhoto] = useState('');
  const [coverPhoto,setCoverPhoto] = useState('');
  const [galleryPhotos,setGalleryPhotos] = useState<string[]>([]);
  const [mediaBusy,setMediaBusy] = useState<ProfileMediaKind | ''>('');
  const [privacySettings,setPrivacySettings] = useState<ChatBookSettings>(defaultSettings);
  const [settingsBusy,setSettingsBusy] = useState(false);
  const [settingsNotice,setSettingsNotice] = useState('');
  const [notifications,setNotifications] = useState<ChatNotification[]>([]);
  const [showNotifications,setShowNotifications] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    try {
      return subscribeToAuth((nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
      }, (error) => {
        setAuthError(friendlyError(error));
        setAuthReady(true);
      });
    } catch (error) {
      setAuthError(friendlyError(error));
      setAuthReady(true);
    }
  }, []);


  useEffect(() => {
    if (!user) { setIncomingRequests([]); return; }
    const stopRequests = subscribeToIncomingRequests(user.uid, setIncomingRequests, (error) => setSocialNotice(error.message));
    const stopConversations = subscribeToConversations(user.uid, setConversations, (error) => setSocialNotice(error.message));
    return () => { stopRequests(); stopConversations(); };
  }, [user]);


  useEffect(() => {
    if (!user) { setNotifications([]); return; }
    return subscribeToNotifications(user.uid, setNotifications, error => setSocialNotice(error.message));
  }, [user]);

  useEffect(() => {
    if (!user || page !== 'settings') return;
    let active = true;
    void loadChatBookSettings(user.uid).then(value => { if (active) setPrivacySettings(value); })
      .catch(error => { if (active) setSettingsNotice(friendlyError(error)); });
    return () => { active = false; };
  }, [user, page]);

  useEffect(() => {
    if (!user || page !== 'profile') return;
    let active = true;
    void getProfileMedia(user.uid).then(media => {
      if (!active) return;
      setProfilePhoto(media.photoURL || user.photoURL || '');
      setCoverPhoto(media.coverURL);
      setGalleryPhotos(media.galleryURLs);
    }).catch(error => { if (active) setProfileNotice(friendlyError(error)); });
    return () => { active = false; };
  }, [user, page]);

  useEffect(() => {
    if (!user || !activeConversationId) { setMessages([]); return; }
    return subscribeToMessages(activeConversationId, setMessages, (error) => setSocialNotice(error.message));
  }, [user, activeConversationId]);

  async function sendCurrentMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !activeConversationId || !draft.trim()) return;
    setMessageBusy(true);
    try {
      await sendTextMessage({ conversationId: activeConversationId, senderId: user.uid, text: draft });
      setDraft('');
    } catch (error) { setSocialNotice(friendlyError(error)); }
    finally { setMessageBusy(false); }
  }

  async function updatePrivacySettings(next: ChatBookSettings) {
    if (!user) return;
    setSettingsBusy(true); setSettingsNotice('');
    try { await saveChatBookSettings(user.uid, next); setPrivacySettings(next); setSettingsNotice('Your privacy settings have been saved.'); }
    catch (error) { setSettingsNotice(friendlyError(error)); }
    finally { setSettingsBusy(false); }
  }

  async function findPeople() {
    if (!user) return;
    setPeopleBusy(true);
    setSocialNotice('');
    try { setPeople((await searchPeople(peopleSearch, user.uid)).filter(person => !privacySettings.blockedUids.includes(person.uid))); }
    catch (error) { setSocialNotice(friendlyError(error)); }
    finally { setPeopleBusy(false); }
  }

  async function requestFriend(person: PublicProfile) {
    if (!user) return;
    try {
      await sendFriendRequest({ senderId: user.uid, senderName: displayNameFor(user), recipientId: person.uid, recipientName: person.displayName });
      setSocialNotice('Friend request sent.');
    } catch (error) { setSocialNotice(friendlyError(error)); }
  }

  async function answerRequest(requestId: string, response: 'accepted' | 'rejected') {
    try {
      if (!user) return;
      await respondToFriendRequest(requestId, response, user.uid);
      setSocialNotice(response === 'accepted' ? 'Friend request accepted.' : 'Friend request declined.');
    } catch (error) { setSocialNotice(friendlyError(error)); }
  }

  if (!authReady) return <main className="auth-shell"><div className="auth-loading"><span className="auth-logo">C<span>.</span></span><p>Preparing your ChatBook…</p></div></main>;
  if (!user) return <><AuthScreen/><UpdateAvailableNotice/>{authError&&<div className="auth-global-error">{authError}</div>}</>;

  const displayName = user.displayName || user.email?.split('@')[0] || 'Your profile';
  const initials = displayName.slice(0,1).toUpperCase();
  const titles:Record<Page,string> = {chats:'Messages',friends:'Friends',profile:'My profile',settings:'Settings'};

  async function handleProfileMedia(kind: ProfileMediaKind, file?: File) {
    if (!user || !file) return;
    if (!file.type.startsWith('image/')) { setProfileNotice('Please choose an image file.'); return; }
    if (file.size > 8 * 1024 * 1024) { setProfileNotice('Image must be 8 MB or smaller.'); return; }
    setMediaBusy(kind); setProfileNotice('');
    try {
      const url = await uploadProfileMedia(user, kind, file);
      if (kind === 'avatar') { setProfilePhoto(url); await user.reload(); setUser({ ...user }); }
      if (kind === 'cover') setCoverPhoto(url);
      if (kind === 'gallery') setGalleryPhotos(current => [url, ...current]);
      setProfileNotice(kind === 'gallery' ? 'Photo added to your gallery.' : 'Photo updated successfully.');
    } catch (error) { setProfileNotice(friendlyError(error)); }
    finally { setMediaBusy(''); }
  }

  async function removePicture(kind: 'avatar' | 'cover') {
    if (!user) return;
    const label = kind === 'avatar' ? 'profile picture' : 'cover picture';
    if (!window.confirm('Remove your ' + label + '?')) return;
    setMediaBusy(kind); setProfileNotice('');
    try {
      await removeProfileMedia(user, kind);
      if (kind === 'avatar') { setProfilePhoto(''); await user.reload(); setUser({ ...user }); }
      else setCoverPhoto('');
      setProfileNotice('Your ' + label + ' has been removed.');
    } catch (error) { setProfileNotice(friendlyError(error)); }
    finally { setMediaBusy(''); }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const nextName = profileName.trim();
    if (!nextName || nextName.length > 60) { setProfileNotice('Enter a name between 1 and 60 characters.'); return; }
    setProfileBusy(true); setProfileNotice('');
    try {
      await updateCurrentProfile(user, nextName);
      setProfileNotice('Your profile name has been updated.');
      setProfileEditor(false);
    } catch (error) { setProfileNotice(friendlyError(error)); }
    finally { setProfileBusy(false); }
  }

  async function logout() {
    setAuthError('');
    try { await signOutCurrentUser(); setMenu(false); }
    catch (error) { setAuthError(friendlyError(error)); }
  }

  return <><UpdateAvailableNotice/><main className="app" data-theme={theme}>
    <aside className="rail"><div className="logo">C<span>.</span></div><nav>
      <button className={page==='chats'?'active':''} title="Messages" onClick={()=>setPage('chats')}><MessageCircle/></button>
      <button className={page==='friends'?'active':''} title="Friends" onClick={()=>setPage('friends')}><Users/></button>
      <button className={page==='profile'?'active':''} title="My profile" onClick={()=>setPage('profile')}><Camera/></button>
      <button className={page==='settings'?'active':''} title="Settings" onClick={()=>setPage('settings')}><Settings/></button>
    </nav><div className="rail-bottom"><button title="Toggle theme" onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun/>:<Moon/>}</button><span className="avatar">{initials}</span></div></aside>
    <section className="main">
      <header><div><small>YOUR SPACE</small><h1>{titles[page]}</h1></div><div className="head-actions">
        <button className="bell" title="Notifications" onClick={()=>setShowNotifications(v=>!v)}><Bell/>{notifications.some(n=>!n.read)&&<span className="notification-count">{notifications.filter(n=>!n.read).length}</span>}</button>
        {showNotifications && <div className="notification-panel"><b>Notifications</b>{notifications.length===0 && <p className="subtle">No notifications yet.</p>}{notifications.slice(0,25).map(n => (<button className="notification-row" key={n.id} onClick={()=>{void markNotificationRead(n.id);setActiveConversationId(n.conversationId);setPage('chats');setShowNotifications(false);}}><strong>{n.senderName}</strong><span>{n.text}</span><small>{n.read?'Read':'New message'}</small></button>))}</div>}
        <button className="account" onClick={()=>setMenu(!menu)}><span className="avatar">{initials}</span><span><b>{displayName}</b><small>{user.email}</small></span><ChevronDown size={15}/></button>{menu&&<div className="menu"><button onClick={()=>{setPage('profile');setMenu(false)}}>View profile</button><button onClick={()=>{setPage('settings');setMenu(false)}}>Preferences</button><button onClick={logout}><LogOut size={14}/> Sign out</button></div>}
      </div></header>
      {authError&&<div className="notice"><ShieldCheck/><div><b>Account notice</b><p>{authError}</p></div><button className="close" onClick={()=>setAuthError('')}><X/></button></div>}
      {page==='chats'&&<div className="chat-layout"><section className="list-panel"><div className="list-title"><div><small>STAY CONNECTED</small><h2>All conversations</h2></div><button className="add" onClick={()=>setModal(true)}><Plus/></button></div><label className="search"><Search/><input placeholder="Search conversations" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="filters"><button className="selected">All</button><button>Unread</button><button>Groups</button></div><div className="conversation-list">{conversations.length===0?<div className="empty-list"><div className="empty-icon"><MessageCircle/></div><b>Your conversations will appear here</b><p>Accept a friend request to open a private chat.</p><button className="outline" onClick={()=>setPage('friends')}><Users/> Find people</button></div>:conversations.map(conversation=><button key={conversation.id} className={activeConversationId===conversation.id?'conversation-item active':'conversation-item'} onClick={()=>setActiveConversationId(conversation.id)}><span className="avatar"><MessageCircle size={15}/></span><span><b>Private conversation</b><small>{conversation.lastMessage||'No messages yet'}</small></span></button>)}</div><footer><i/> Private space <span>·</span> Secure by design</footer></section><section className="message-panel">{activeConversationId?<><div className="conversation-header"><b>Private conversation</b><small>Only members of this conversation can access its messages.</small></div><div className="message-stream">{messages.length===0?<p className="subtle">No messages yet. Say hello.</p>:messages.map(message=><div key={message.id} className={message.senderId===user?.uid?'message-bubble mine':'message-bubble'}><small>{message.senderId===user?.uid?'You':'Friend'}</small><p>{message.text}</p></div>)}</div><form className="message-composer" onSubmit={sendCurrentMessage}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…" maxLength={5000}/><button className="primary" disabled={messageBusy||!draft.trim()}>{messageBusy?'Sending…':'Send'}</button></form></>:<div className="welcome-art"><div className="orbit"><MessageCircle/></div><small>A LITTLE CLOSER, EVERY DAY</small><h2>Your conversations<br/>start here.</h2><p>Accept a friend request to open a private chat.</p><button className="primary" onClick={()=>setPage('friends')}><Users/> Find people</button></div>}<footer>CHATBOOK <span>Messages · Friends · Your profile</span></footer></section></div>}
      {page==='friends'&&<section className="content-card friends-page"><div className="big-icon"><Users/></div><small>YOUR CIRCLE</small><h2>Find your people.</h2><p>Search ChatBook accounts by display name and send a friend request.</p>
        {socialNotice&&<div className="social-notice" role="status">{socialNotice}</div>}
        <form className="people-search" onSubmit={e=>{e.preventDefault();void findPeople();}}><input value={peopleSearch} onChange={e=>setPeopleSearch(e.target.value)} placeholder="Enter at least 2 letters" minLength={2}/><button className="primary" disabled={peopleBusy||peopleSearch.trim().length<2}>{peopleBusy?'Searching…':'Search'}</button></form>
        {people.length>0&&<div className="people-results">{people.map(person=><div className="person-row" key={person.uid}><span className="avatar">{person.displayName.slice(0,1).toUpperCase()}</span><div><b>{person.displayName}</b><small>ChatBook member</small></div><button className="outline" onClick={()=>void requestFriend(person)}>Add friend</button><button className="outline" onClick={()=>void updatePrivacySettings({...privacySettings,blockedUids:[...new Set([...privacySettings.blockedUids,person.uid])]})}>Block</button></div>)}</div>}
        {peopleSearch.trim().length>=2&&people.length===0&&!peopleBusy&&<p className="subtle">No search results yet. Try another name.</p>}
        <div className="requests-block"><h3>Friend requests <span>{incomingRequests.length}</span></h3>{incomingRequests.length===0?<p className="subtle">No pending requests.</p>:incomingRequests.map(request=><div className="person-row" key={request.id}><span className="avatar">{(request.senderName||'U').slice(0,1).toUpperCase()}</span><div><b>{request.senderName||'ChatBook user'}</b><small>Wants to connect</small></div><button className="primary" onClick={()=>void answerRequest(request.id,'accepted')}>Accept</button><button className="outline" onClick={()=>void answerRequest(request.id,'rejected')}>Decline</button></div>)}</div>
      </section>}
      {page==='profile'&&<section className="profile-page"><div className="cover" style={coverPhoto?{backgroundImage:`linear-gradient(#0003,#0003),url("${coverPhoto}")`,backgroundSize:'cover',backgroundPosition:'center'}:undefined}><label className="outline upload-control"><Image/> {mediaBusy==='cover'?'Uploading…':'Change cover photo'}<input type="file" accept="image/*" disabled={!!mediaBusy} onChange={e=>void handleProfileMedia('cover',e.target.files?.[0])}/></label>{coverPhoto&&<button className="outline" disabled={!!mediaBusy} onClick={()=>void removePicture('cover')}>Remove cover</button>}</div><div className="profile-card"><div className="profile-identity"><div className="profile-avatar-wrap">{profilePhoto||user.photoURL?<img className="avatar profile-avatar profile-photo" src={profilePhoto||user.photoURL||''} alt="Profile"/>:<span className="avatar profile-avatar">{initials}</span>}<label className="photo-edit upload-control" title="Change profile photo"><Camera/><input type="file" accept="image/*" disabled={!!mediaBusy} onChange={e=>void handleProfileMedia('avatar',e.target.files?.[0])}/></label>{profilePhoto&&<button className="outline" disabled={!!mediaBusy} onClick={()=>void removePicture('avatar')}>Remove photo</button>}</div><div className="profile-heading"><small>PERSONAL PROFILE</small><h2>{displayName}</h2><p>{user.email}</p></div></div><div className="profile-actions"><button className="outline" onClick={()=>{setProfileName(displayName);setProfileNotice('');setProfileEditor(true);}}><Camera/> Edit name</button><label className="primary upload-control">{mediaBusy==='gallery'?'Uploading…':'Add photos'}<Image/><input type="file" accept="image/*" disabled={!!mediaBusy} onChange={e=>void handleProfileMedia('gallery',e.target.files?.[0])}/></label></div>{profileNotice&&<div className="social-notice" role="status">{profileNotice}</div>}<div className="gallery-section"><div className="gallery-title"><b>Photo gallery</b><span>{galleryPhotos.length} photos</span></div>{galleryPhotos.length===0?<div className="gallery"><Image/><b>Your photo gallery</b><span>Photos you add will appear here</span></div>:<div className="gallery-grid">{galleryPhotos.map((url,index)=><img key={url+index} src={url} alt={`Gallery photo ${index+1}`}/>)}</div>}</div></div></section>}
      {page==='settings'&&<section className="content-card settings"><small>SETTINGS & PRIVACY</small><h2>Control your space.</h2><p className="subtle">These choices are saved to your ChatBook account.</p>{settingsNotice&&<div className="social-notice" role="status">{settingsNotice}</div>}<div className="setting"><div><b>Appearance</b><p>Choose light or dark mode.</p></div><button className="outline" onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun/>:<Moon/>}{theme==='dark'?'Light mode':'Dark mode'}</button></div><div className="setting"><div><b>Profile discoverability</b><p>{privacySettings.profileVisibility==='public'?'Your profile can appear in people search.':'Your profile is hidden from people search and other users cannot open it.'}</p></div><button className="outline" disabled={settingsBusy} onClick={()=>void updatePrivacySettings({...privacySettings,profileVisibility:privacySettings.profileVisibility==='public'?'private':'public'})}>{privacySettings.profileVisibility==='public'?'Public':'Private'}</button></div><div className="setting"><div><b>Friend requests</b><p>{privacySettings.allowFriendRequests?'Other members can send you friend requests.':'New friend requests are turned off.'}</p></div><button className="outline" disabled={settingsBusy} onClick={()=>void updatePrivacySettings({...privacySettings,allowFriendRequests:!privacySettings.allowFriendRequests})}>{privacySettings.allowFriendRequests?'On':'Off'}</button></div><div className="setting"><div><b>Blocked accounts</b><p>Blocked accounts cannot send you friend requests or message you.</p></div><ShieldCheck/></div>{privacySettings.blockedUids.length===0?<p className="subtle">No blocked accounts.</p>:privacySettings.blockedUids.map(uid=><div className="person-row" key={uid}><div><b>Blocked ChatBook account</b><small>{uid}</small></div><button className="outline" disabled={settingsBusy} onClick={()=>void updatePrivacySettings({...privacySettings,blockedUids:privacySettings.blockedUids.filter(id=>id!==uid)})}>Unblock</button></div>)}<div className="setting"><div><b>Account</b><p>{user.email}</p></div><button className="outline" onClick={logout}><LogOut/> Sign out</button></div><div className="setting"><div><b>Notifications</b><p>Push and message alerts are not available yet.</p></div><Bell/></div><div className="setting"><div><b>Help & support</b><p>ChatBook account and privacy settings.</p></div><CircleHelp/></div></section>}
    </section>
    {profileEditor&&<div className="backdrop" onClick={()=>setProfileEditor(false)}><section className="modal" onClick={e=>e.stopPropagation()}><button className="close modal-close" onClick={()=>setProfileEditor(false)}><X/></button><div className="big-icon"><Camera/></div><small>PROFILE SETTINGS</small><h2>Edit your profile</h2><p>Update the name shown to people on ChatBook.</p><form className="profile-edit-form" onSubmit={saveProfile}><label>Display name<input value={profileName} onChange={e=>setProfileName(e.target.value)} maxLength={60} required autoFocus/></label>{profileNotice&&<div className="social-notice" role="alert">{profileNotice}</div>}<button className="primary full" type="submit" disabled={profileBusy}>{profileBusy?'Saving…':'Save changes'}</button></form></section></div>}
    {modal&&<div className="backdrop" onClick={()=>setModal(false)}><section className="modal" onClick={e=>e.stopPropagation()}><button className="close modal-close" onClick={()=>setModal(false)}><X/></button><div className="big-icon"><MessageCircle/></div><small>NEW CONVERSATION</small><h2>Let's get talking.</h2><p>Your account is ready. Friend search and private/group messaging are the next features being connected.</p><div className="modal-status"><i/> Account connected</div><button className="primary full" onClick={()=>setModal(false)}>Got it</button></section></div>}
  </main>;
}
