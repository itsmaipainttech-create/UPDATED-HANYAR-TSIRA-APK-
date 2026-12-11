import type { LanguageCode } from '../types/database';

export interface Translations {
  brandName: string;
  tagline: string;
  nav: {
    home: string;
    quran: string;
    scholars: string;
    audios: string;
    videos: string;
    reels: string;
    explore: string;
    adhkar: string;
    bookmarks: string;
    downloads: string;
    messages: string;
    notifications: string;
    profile: string;
    settings: string;
    help: string;
    about: string;
    admin: string;
    upload: string;
    installApp: string;
    signIn: string;
    signOut: string;
  };
  auth: {
    signInWithGoogle: string;
    signInRequiredTitle: string;
    signInRequiredDesc: string;
    cancel: string;
    continuingWithGoogle: string;
    authErrorTitle: string;
    retry: string;
    suspendedTitle: string;
    suspendedReasonLabel: string;
    maintenanceTitle: string;
    adminAccessBtn: string;
    pinLockTitle: string;
    pinLockDesc: string;
    pinUnlockBtn: string;
    pinForgotBtn: string;
    pinInvalid: string;
    offlineTitle: string;
    offlineDesc: string;
    offlineModeBanner: string;
    orContinueWith: string;
    tabSignIn: string;
    tabCreateAccount: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    confirmPasswordLabel: string;
    signInWithEmailBtn: string;
    createAccountBtn: string;
    signingInEmail: string;
    creatingAccount: string;
    forgotPassword: string;
    backToSignIn: string;
    sendResetBtn: string;
    resetSentMsg: string;
    verifyEmailNotice: string;
    passwordMismatch: string;
    passwordTooShort: string;
    invalidEmail: string;
    fullNameRequired: string;
    recoveryTitle: string;
    recoveryDesc: string;
    saveNewPasswordBtn: string;
    passwordUpdatedMsg: string;
    showPassword: string;
    hidePassword: string;
  };
  home: {
    welcomeHeadline: string;
    welcomeSub: string;
    watchNow: string;
    exploreLibrary: string;
    announcements: string;
    featuredScholars: string;
    featuredAudios: string;
    latestVideos: string;
    trendingReels: string;
    categories: string;
    playlists: string;
    seeAll: string;
    searchPlaceholder: string;
    noContentTitle: string;
    noContentDesc: string;
    continueListening: string;
  };
  scholars: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    allLanguages: string;
    sortFeatured: string;
    sortFollowers: string;
    sortName: string;
    follow: string;
    following: string;
    biography: string;
    audios: string;
    videos: string;
    reels: string;
    followers: string;
    noScholars: string;
    backToScholars: string;
    shareScholar: string;
    linkCopied: string;
    readMore: string;
    showLess: string;
    books: string;
    allBooks: string;
    backToBooks: string;
    playAll: string;
    otherAudios: string;
    lessonsCount: string;
    noBooks: string;
    close: string;
  };
  media: {
    audiosTitle: string;
    videosTitle: string;
    allTab: string;
    featuredTab: string;
    playlistsTab: string;
    recentlyPlayedTab: string;
    favoritesTab: string;
    allCategories: string;
    play: string;
    pause: string;
    download: string;
    bookmark: string;
    bookmarked: string;
    favorite: string;
    addToPlaylist: string;
    speed: string;
    shuffle: string;
    repeat: string;
    repeatOff: string;
    repeatAll: string;
    repeatOne: string;
    queue: string;
    comments: string;
    writeComment: string;
    post: string;
    noAudios: string;
    noVideos: string;
    createPlaylist: string;
    playlistTitlePlaceholder: string;
    sleepTimer: string;
    sleepOff: string;
    studyNotes: string;
    studyNotesPlaceholder: string;
    notesSaved: string;
    share: string;
    linkCopied: string;
    booksSubtitle: string;
    chooseBookPrompt: string;
    saveOffline: string;
    savedOffline: string;
    savingOffline: string;
    playbackFailed: string;
    retryPlayback: string;
    buffering: string;
    allAudiosLabel: string;
  };
  adhkar: {
    title: string;
    subtitle: string;
    todayTotal: string;
    tasbihTitle: string;
    tapToCount: string;
    rounds: string;
    reset: string;
    selectDhikr: string;
    dailyAdhkarTitle: string;
    morning: string;
    evening: string;
    completed: string;
    countOnce: string;
    tasbihMode: string;
    asmaMode: string;
    searchNamesPlaceholder: string;
    streakDays: string;
    practiceInTasbih: string;
    memorized: string;
  };
  reels: {
    following: string;
    forYou: string;
    uploadReel: string;
    drafts: string;
    like: string;
    comment: string;
    share: string;
    report: string;
    captionLabel: string;
    audioTitleLabel: string;
    visibilityLabel: string;
    publicVis: string;
    followersVis: string;
    privateVis: string;
    publish: string;
    saveDraft: string;
    noReels: string;
    reply: string;
    addReply: string;
    reportReasonPlaceholder: string;
    submitReport: string;
    mute: string;
    unmute: string;
    tapToPlay: string;
    deleteReel: string;
    deleteReelConfirmTitle: string;
    deleteReelConfirmDesc: string;
    deleting: string;
    switchPlayer: string;
  };
  social: {
    messagesTitle: string;
    newConversation: string;
    searchUsersPlaceholder: string;
    typeMessage: string;
    send: string;
    noConversations: string;
    notificationsTitle: string;
    markAllRead: string;
    noNotifications: string;
    editProfile: string;
    saveChanges: string;
    followers: string;
    following: string;
    likes: string;
    saved: string;
    blockUser: string;
    unblockUser: string;
    messageUser: string;
    discoverPeople: string;
    suggestedUsers: string;
    noFollowersYet: string;
    noFollowingYet: string;
    scholarsFollowing: string;
  };
  settings: {
    title: string;
    languageLabel: string;
    themeLabel: string;
    dark: string;
    light: string;
    system: string;
    privacyTitle: string;
    privateAccount: string;
    allowDmFrom: string;
    everyone: string;
    followersOnly: string;
    nobody: string;
    pinTitle: string;
    pinDesc: string;
    enablePin: string;
    disablePin: string;
    enterNewPin: string;
    blockedUsersTitle: string;
    noBlockedUsers: string;
    offlineAudioTitle: string;
    offlineAudioDesc: string;
    autoSaveOfflineLabel: string;
    autoSaveOfflineHint: string;
    savedAudiosCount: string;
    clearOfflineCache: string;
    offlineSavedSectionTitle: string;
    offlineDownloadSectionTitle: string;
    noOfflineSavedYet: string;
    accountTitle: string;
    accountDesc: string;
    signedInAs: string;
    newPasswordLabel: string;
    updatePasswordBtn: string;
    editProfileBtn: string;
    accountUpdateTip: string;
  };
  admin: {
    title: string;
    dashboard: string;
    content: string;
    users: string;
    admins: string;
    addAdmin: string;
    moderation: string;
    broadcasts: string;
    settings: string;
    logs: string;
    maintenanceMode: string;
    totalUsers: string;
    totalVideos: string;
    totalAudios: string;
    totalLikes: string;
    totalReels: string;
    pendingReports: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  en: {
    brandName: 'HANYAR TSIRA',
    tagline: 'Guidance for a Better Life',
    nav: {
      home: 'Home',
      quran: "Read Qur'an",
      scholars: 'Scholars',
      audios: 'Audios',
      videos: 'Videos',
      reels: 'Reels',
      explore: 'Explore',
      adhkar: 'Tasbih & Adhkar',
      bookmarks: 'Bookmarks',
      downloads: 'Downloads',
      messages: 'Messages',
      notifications: 'Notifications',
      profile: 'Profile',
      settings: 'Settings',
      help: 'Help & Support',
      about: 'About App',
      admin: 'Admin Panel',
      upload: 'Upload Reel',
      installApp: 'Install App',
      signIn: 'Sign In',
      signOut: 'Sign Out',
    },
    auth: {
      signInWithGoogle: 'Continue with Google',
      signInRequiredTitle: 'Sign in to Hanyar Tsira',
      signInRequiredDesc:
        'Public browsing is open to everyone. Sign in with Google or create an account with your Gmail/Email & password to like, comment, follow scholars, bookmark, message, or upload Da\'awah reels.',
      cancel: 'Cancel',
      continuingWithGoogle: 'Connecting to Google...',
      authErrorTitle: 'Authentication Notice',
      retry: 'Retry',
      suspendedTitle: 'Account Suspended',
      suspendedReasonLabel: 'Reason',
      maintenanceTitle: 'Scheduled Maintenance',
      adminAccessBtn: 'Admin Sign In',
      pinLockTitle: 'Application PIN Required',
      pinLockDesc: 'Enter your 4–8 digit Hanyar Tsira security PIN to continue.',
      pinUnlockBtn: 'Unlock',
      pinForgotBtn: 'Forgot PIN? Disable PIN Lock',
      pinInvalid: 'Incorrect PIN. Please try again.',
      offlineTitle: 'You are offline',
      offlineDesc: 'Connect to the internet to browse Islamic lectures, videos, and reels.',
      offlineModeBanner: 'Offline mode: Tasbih & Adhkar and saved notes remain available.',
      orContinueWith: 'OR USE EMAIL & PASSWORD',
      tabSignIn: 'Sign In',
      tabCreateAccount: 'Create Account',
      fullNameLabel: 'Full Name',
      fullNamePlaceholder: 'Enter your full name',
      emailLabel: 'Gmail / Email Address',
      emailPlaceholder: 'example@gmail.com',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Minimum 6 characters',
      confirmPasswordLabel: 'Confirm Password',
      signInWithEmailBtn: 'Sign In with Email',
      createAccountBtn: 'Create Account',
      signingInEmail: 'Signing in...',
      creatingAccount: 'Creating account...',
      forgotPassword: 'Forgot password?',
      backToSignIn: 'Back to Sign In',
      sendResetBtn: 'Send Reset Link',
      resetSentMsg: 'Password reset link sent! Please check your Gmail/email inbox (and Spam folder).',
      verifyEmailNotice:
        'Account created! Please check your Gmail/email inbox and click the confirmation link before signing in.',
      passwordMismatch: 'Passwords do not match.',
      passwordTooShort: 'Password must be at least 6 characters.',
      invalidEmail: 'Please enter a valid Gmail or email address.',
      fullNameRequired: 'Please enter your full name.',
      recoveryTitle: 'Set New Account Password',
      recoveryDesc: 'Enter a new password to finish updating your Hanyar Tsira account.',
      saveNewPasswordBtn: 'Update Password',
      passwordUpdatedMsg: 'Your account password has been updated successfully.',
      showPassword: 'Show',
      hidePassword: 'Hide',
    },
    home: {
      welcomeHeadline: 'Authentic Islamic Guidance & Da\'awah Media',
      welcomeSub:
        'Listen to trusted scholars, watch lectures, explore curated playlists, and share beneficial short Da\'awah reels.',
      watchNow: 'Watch Videos',
      exploreLibrary: 'Browse Audios',
      announcements: 'Announcements',
      featuredScholars: 'Featured Scholars',
      featuredAudios: 'Featured Audios',
      latestVideos: 'Latest Videos',
      trendingReels: 'Trending Reels',
      categories: 'Categories',
      playlists: 'Playlists',
      seeAll: 'See All',
      searchPlaceholder: 'Search scholars, lectures, audios, videos, or reels...',
      noContentTitle: 'Library Ready for Content',
      noContentDesc:
        'Your Supabase database is connected. Administrators can publish scholars, audios, videos, banners, and announcements from the Admin Panel.',
      continueListening: 'Continue Listening',
    },
    scholars: {
      title: 'Islamic Scholars Library',
      subtitle: 'Discover verified scholars, biographies, audio series, and video lectures.',
      searchPlaceholder: 'Search scholars by name or country...',
      allLanguages: 'All Languages',
      sortFeatured: 'Featured',
      sortFollowers: 'Most Followed',
      sortName: 'Name (A–Z)',
      follow: 'Follow',
      following: 'Following',
      biography: 'Biography',
      audios: 'Audios',
      videos: 'Videos',
      reels: 'Related Reels',
      followers: 'Followers',
      noScholars: 'No scholars published yet.',
      backToScholars: 'Back to Scholars',
      shareScholar: 'Share',
      linkCopied: 'Copied!',
      readMore: 'Read full biography',
      showLess: 'Show less',
      books: 'Books',
      allBooks: 'All Books',
      backToBooks: 'Back to Books',
      playAll: 'Play All',
      otherAudios: 'Other Lectures',
      lessonsCount: 'Lessons',
      noBooks: 'No books or lectures yet.',
      close: 'Close',
    },
    media: {
      audiosTitle: 'Audio Library',
      videosTitle: 'Video Library',
      allTab: 'All',
      featuredTab: 'Featured',
      playlistsTab: 'Playlists',
      recentlyPlayedTab: 'Recently Played',
      favoritesTab: 'Favorites',
      allCategories: 'All Categories',
      play: 'Play',
      pause: 'Pause',
      download: 'Download',
      bookmark: 'Bookmark',
      bookmarked: 'Bookmarked',
      favorite: 'Favorite',
      addToPlaylist: 'Add to Playlist',
      speed: 'Speed',
      shuffle: 'Shuffle',
      repeat: 'Repeat',
      repeatOff: 'Off',
      repeatAll: 'All',
      repeatOne: 'One',
      queue: 'Queue',
      comments: 'Comments',
      writeComment: 'Write a beneficial comment...',
      post: 'Post',
      noAudios: 'No audio lectures available yet.',
      noVideos: 'No video lectures available yet.',
      createPlaylist: 'Create Playlist',
      playlistTitlePlaceholder: 'New playlist title...',
      sleepTimer: 'Sleep Timer',
      sleepOff: 'Off',
      studyNotes: 'Study Notes',
      studyNotesPlaceholder: 'Write personal takeaways, Quran/Hadith references, or reminders from this lecture...',
      notesSaved: 'Saved on device',
      share: 'Share',
      linkCopied: 'Link copied!',
      booksSubtitle: 'Select a book to view and listen to its lectures under the scholar.',
      chooseBookPrompt: 'Choose a Book',
      saveOffline: 'Save Offline',
      savedOffline: 'Saved Offline',
      savingOffline: 'Saving...',
      playbackFailed: 'Unable to play audio. Tap Retry.',
      retryPlayback: 'Retry',
      buffering: 'Loading audio...',
      allAudiosLabel: 'Books',
    },
    adhkar: {
      title: 'Tasbih & Daily Adhkar',
      subtitle: 'Offline digital dhikr counter with authentic Morning & Evening supplications.',
      todayTotal: "Today's Total",
      tasbihTitle: 'Digital Tasbih',
      tapToCount: 'Tap to count',
      rounds: 'Completed rounds',
      reset: 'Reset',
      selectDhikr: 'Choose Dhikr Phrase',
      dailyAdhkarTitle: 'Morning & Evening Adhkar',
      morning: 'Morning',
      evening: 'Evening',
      completed: 'Completed',
      countOnce: 'Count',
      tasbihMode: 'Tasbih & Adhkar',
      asmaMode: '99 Names of Allah',
      searchNamesPlaceholder: 'Search 99 Names of Allah...',
      streakDays: 'Day Streak',
      practiceInTasbih: 'Recite in Tasbih',
      memorized: 'Memorized',
    },
    reels: {
      following: 'Following',
      forYou: 'For You',
      uploadReel: 'Upload Reel',
      drafts: 'Drafts',
      like: 'Like',
      comment: 'Comment',
      share: 'Share',
      report: 'Report',
      captionLabel: 'Caption & Hashtags (e.g. #Islam #Diniyya #Tsira)',
      audioTitleLabel: 'Audio Attribution',
      visibilityLabel: 'Visibility',
      publicVis: 'Public',
      followersVis: 'Followers Only',
      privateVis: 'Private',
      publish: 'Publish Reel',
      saveDraft: 'Save Draft',
      noReels: 'No reels published yet. Be the first to share a beneficial reminder.',
      reply: 'Reply',
      addReply: 'Write a reply...',
      reportReasonPlaceholder: 'Describe why this reel violates community guidelines...',
      submitReport: 'Submit Report',
      mute: 'Mute',
      unmute: 'Unmute',
      tapToPlay: 'Tap to play',
      deleteReel: 'Delete',
      deleteReelConfirmTitle: 'Delete this Reel?',
      deleteReelConfirmDesc: 'This will permanently remove your reel and its comments.',
      deleting: 'Deleting...',
      switchPlayer: 'Switch Player',
    },
    social: {
      messagesTitle: 'Direct Messages',
      newConversation: 'New Message',
      searchUsersPlaceholder: 'Search members by name or @username...',
      typeMessage: 'Write a message...',
      send: 'Send',
      noConversations: 'No conversations yet. Start a message with a community member.',
      notificationsTitle: 'Notifications',
      markAllRead: 'Mark All Read',
      noNotifications: 'You are all caught up.',
      editProfile: 'Edit Profile',
      saveChanges: 'Save Changes',
      followers: 'Followers',
      following: 'Following',
      likes: 'Likes',
      saved: 'Saved',
      blockUser: 'Block User',
      unblockUser: 'Unblock User',
      messageUser: 'Message',
      discoverPeople: 'Find People',
      suggestedUsers: 'Suggested People',
      noFollowersYet: 'No followers yet.',
      noFollowingYet: 'Not following anyone yet.',
      scholarsFollowing: 'Scholars Followed',
    },
    settings: {
      title: 'Settings & Preferences',
      languageLabel: 'Interface Language',
      themeLabel: 'Appearance Theme',
      dark: 'Dark',
      light: 'Light',
      system: 'System',
      privacyTitle: 'Privacy Controls',
      privateAccount: 'Private Account',
      allowDmFrom: 'Allow Direct Messages From',
      everyone: 'Everyone',
      followersOnly: 'Followers Only',
      nobody: 'Nobody',
      pinTitle: 'Application Security PIN (4–8 Digits)',
      pinDesc: 'Protect access to your account on this device with a hashed PostgreSQL PIN.',
      enablePin: 'Set / Update PIN',
      disablePin: 'Disable PIN Lock',
      enterNewPin: 'Enter 4–8 digit PIN',
      blockedUsersTitle: 'Blocked Accounts',
      noBlockedUsers: 'No blocked accounts.',
      offlineAudioTitle: 'Offline Audio Storage',
      offlineAudioDesc: 'Automatically save audios to your device as you listen so you can replay them without internet.',
      autoSaveOfflineLabel: 'Auto-Save Played Audios Offline',
      autoSaveOfflineHint: 'Audios you play will be cached automatically for offline listening.',
      savedAudiosCount: 'Saved on device',
      clearOfflineCache: 'Clear Offline Audios',
      offlineSavedSectionTitle: 'Saved Offline on This Device',
      offlineDownloadSectionTitle: 'Downloadable Audio Library',
      noOfflineSavedYet: 'No audios saved offline yet. Turn on Auto-Save in Settings or tap Save Offline on any audio.',
      accountTitle: 'Account Update & Password',
      accountDesc: 'Keep your account details updated or set/change a password so you can always sign in with Gmail & password too.',
      signedInAs: 'Signed in email',
      newPasswordLabel: 'New / Updated Password',
      updatePasswordBtn: 'Update Password',
      editProfileBtn: 'Update Profile Info',
      accountUpdateTip: 'You can update your name, @username, photo, and password anytime.',
    },
    admin: {
      title: 'Admin Control Panel',
      dashboard: 'Dashboard',
      content: 'Islamic CMS',
      users: 'Users',
      admins: 'Admins',
      addAdmin: 'Add Admin',
      moderation: 'Moderation',
      broadcasts: 'Broadcasts',
      settings: 'Settings',
      logs: 'Audit Logs',
      maintenanceMode: 'Maintenance Mode',
      totalUsers: 'Total Users',
      totalVideos: 'Total Videos',
      totalAudios: 'Total Audios',
      totalLikes: 'Total Likes',
      totalReels: 'Total Reels',
      pendingReports: 'Pending Reports',
    },
  },
  ha: {
    brandName: 'HANYAR TSIRA',
    tagline: 'Shiriya zuwa ga Rayuwa Mafi Kyau',
    nav: {
      home: 'Gida',
      quran: "Karanta Al-Kur'ani",
      scholars: 'Malamai',
      audios: 'Sauti',
      videos: 'Bidiyo',
      reels: 'Reels',
      explore: 'Bincika',
      adhkar: 'Tasbihi da Azkar',
      bookmarks: 'Ajiyayyu',
      downloads: 'Sauke-sauke',
      messages: 'Saƙonni',
      notifications: 'Sanarwa',
      profile: 'Asusu',
      settings: 'Saituna',
      help: 'Taimako',
      about: 'Game da Mu',
      admin: 'Gudanarwa',
      upload: 'Ɗora Reel',
      installApp: 'Sanya App',
      signIn: 'Shiga',
      signOut: 'Fita',
    },
    auth: {
      signInWithGoogle: 'Shiga da Google',
      signInRequiredTitle: 'Shiga cikin Hanyar Tsira',
      signInRequiredDesc:
        'Kowa zai iya dubawa kyauta. Zaɓi shiga da Google ko ƙirƙiri sabon asusu da Gmail da Password domin yin Like, sharhi, bin malamai, saƙo, ko ɗora Reels.',
      cancel: 'Soke',
      continuingWithGoogle: 'Ana haɗawa da Google...',
      authErrorTitle: 'Sanarwar Shiga',
      retry: 'Sake Gwadawa',
      suspendedTitle: 'An Dakatar da Asusu',
      suspendedReasonLabel: 'Dalili',
      maintenanceTitle: 'Gyaran Tsari',
      adminAccessBtn: 'Shigar Admin',
      pinLockTitle: 'Ana Buƙatar Lambar Tsaro (PIN)',
      pinLockDesc: 'Shigar da lambar sirri mai lambobi 4–8 domin ci gaba.',
      pinUnlockBtn: 'Buɗe',
      pinForgotBtn: 'Ka manta PIN? Cire Kullen PIN',
      pinInvalid: 'Lambar PIN ba daidai ba ce.',
      offlineTitle: 'Ba ka da intanet',
      offlineDesc: 'Haɗa da intanet domin kallon karatuttuka, bidiyo, da reels.',
      offlineModeBanner: 'Yanayin rashin intanet: Za ka iya amfani da Tasbihi da bayanan da ka adana.',
      orContinueWith: 'KO YI AMFANI DA GMAIL DA PASSWORD',
      tabSignIn: 'Shiga Asusu',
      tabCreateAccount: 'Ƙirƙiri Sabon Asusu',
      fullNameLabel: 'Cikakken Suna',
      fullNamePlaceholder: 'Shigar da cikakken sunanka',
      emailLabel: 'Adireshin Gmail / Email',
      emailPlaceholder: 'misali@gmail.com',
      passwordLabel: 'Kalmar Sirri (Password)',
      passwordPlaceholder: 'Aƙalla haruffa 6',
      confirmPasswordLabel: 'Tabbatar da Kalmar Sirri',
      signInWithEmailBtn: 'Shiga da Gmail / Email',
      createAccountBtn: 'Ƙirƙiri Asusu',
      signingInEmail: 'Ana shiga...',
      creatingAccount: 'Ana ƙirƙirar asusu...',
      forgotPassword: 'Ka manta kalmar sirri?',
      backToSignIn: 'Koma wurin Shiga',
      sendResetBtn: 'Aika Hanyar Sabunta Password',
      resetSentMsg: 'An aika saƙo zuwa Gmail/email dinka! Duba akwatin saƙonka (ko Spam) don sauya kalmar sirri.',
      verifyEmailNotice:
        'An ƙirƙiri asusunka lafiya! Duba Gmail/email dinka ka danna hanyar tabbatarwa kafin ka shiga.',
      passwordMismatch: 'Kalmomin sirrin biyu ba su yi daidai ba.',
      passwordTooShort: 'Kalmar sirri ta kasance aƙalla haruffa 6.',
      invalidEmail: 'Da fatan a shigar da ingantaccen adireshin Gmail ko Email.',
      fullNameRequired: 'Da fatan a shigar da cikakken sunanka.',
      recoveryTitle: 'Saita Sabon Password',
      recoveryDesc: 'Shigar da sabuwar kalmar sirri domin kammala sabunta asusunka na Hanyar Tsira.',
      saveNewPasswordBtn: 'Sabunta Password',
      passwordUpdatedMsg: 'An sabunta kalmar sirrin asusunka lafiya!',
      showPassword: 'Nuna',
      hidePassword: 'Ɓoye',
    },
    home: {
      welcomeHeadline: 'Diniyya da Hasken Rayuwa',
      welcomeSub:
        'Saurari karatuttukan malamai, kalli bidiyoyi masu amfani, bincika jerin lakcoci, da yaɗa gajerun bidiyoyin Da\'awah.',
      watchNow: 'Kalli Yanzu',
      exploreLibrary: 'Saurari Sauti',
      announcements: 'Sanarwa',
      featuredScholars: 'Fitattun Scholars',
      featuredAudios: 'Fitattun Sauti',
      latestVideos: 'Sabbin Videos',
      trendingReels: 'Reels masu Tashe',
      categories: 'Rukunai',
      playlists: 'Jerin Lakcoci',
      seeAll: 'Duba Duka',
      searchPlaceholder: 'Nemo malamai, karatuttuka, sauti, bidiyo, ko reels...',
      noContentTitle: 'Shafin yana Shirye',
      noContentDesc:
        'An haɗa database din Supabase. Admin na iya ƙara malamai, sauti, bidiyo, da sanarwa daga Admin Panel.',
      continueListening: 'Ci gaba da Sauraro',
    },
    scholars: {
      title: 'Laburaren Malamai',
      subtitle: 'Gano malamai masu aminci, tarihinsu, karatuttukan sauti, da bidiyo.',
      searchPlaceholder: 'Nemo malami ta suna ko ƙasa...',
      allLanguages: 'Dukkan Harsuna',
      sortFeatured: 'Fitattu',
      sortFollowers: 'Masu Mabiya',
      sortName: 'Suna (A–Z)',
      follow: 'Bi',
      following: 'Ana Bi',
      biography: 'Tarihi',
      audios: 'Sauti',
      videos: 'Bidiyo',
      reels: 'Reels Masu Alaƙa',
      followers: 'Mabiya',
      noScholars: 'Ba a saka malamai tukuna ba.',
      backToScholars: 'Koma Malamai',
      shareScholar: 'Raba',
      linkCopied: 'An kwafi!',
      readMore: 'Karanta cikakken tarihi',
      showLess: 'Rage gani',
      books: 'Littattafai',
      allBooks: 'Dukkan Littattafai',
      backToBooks: 'Koma Littattafai',
      playAll: 'Kunna Duka',
      otherAudios: 'Sauran Karatuttuka',
      lessonsCount: 'Darasai',
      noBooks: 'Babu littattafai tukuna.',
      close: 'Rufe',
    },
    media: {
      audiosTitle: 'Laburaren Sauti',
      videosTitle: 'Laburaren Bidiyo',
      allTab: 'Duka',
      featuredTab: 'Fitattu',
      playlistsTab: 'Playlists',
      recentlyPlayedTab: 'Waɗanda Aka Kunna',
      favoritesTab: 'Waɗanda Aka Fi So',
      allCategories: 'Dukkan Rukunai',
      play: 'Kunna',
      pause: 'Tsayar',
      download: 'Sauke',
      bookmark: 'Ajiye',
      bookmarked: 'An Ajiye',
      favorite: 'Fi So',
      addToPlaylist: 'Saka a Playlist',
      speed: 'Gudu',
      shuffle: 'Haɗawa',
      repeat: 'Maimaitawa',
      repeatOff: 'Kashe',
      repeatAll: 'Duka',
      repeatOne: 'Ɗaya',
      queue: 'Jeri',
      comments: 'Sharhi',
      writeComment: 'Rubuta sharhi mai amfani...',
      post: 'Aika',
      noAudios: 'Babu sauti tukuna.',
      noVideos: 'Babu bidiyo tukuna.',
      createPlaylist: 'Ƙirƙiri Playlist',
      playlistTitlePlaceholder: 'Sunan sabon playlist...',
      sleepTimer: 'Lokacin Tsayarwa',
      sleepOff: 'Kashe',
      studyNotes: 'Bayanan Karatu',
      studyNotesPlaceholder: 'Rubuta fa’idodi, ayoyi, ko hadisan da ka koya daga wannan karatu...',
      notesSaved: 'An adana a wayarka',
      share: 'Raba',
      linkCopied: 'An kwafi hanyar!',
      booksSubtitle: 'Zaɓi littafi domin ganin malamin da yake ƙarƙashinsa da sauraron darussa.',
      chooseBookPrompt: 'Zaɓi Littafi',
      saveOffline: 'Ajiye Offline',
      savedOffline: 'An Ajiye Offline',
      savingOffline: 'Ana Ajiyewa...',
      playbackFailed: 'Sauti bai tashi ba. Danna Sake Gwadawa.',
      retryPlayback: 'Sake Gwadawa',
      buffering: 'Ana buɗe sauti...',
      allAudiosLabel: 'Littattafai',
    },
    adhkar: {
      title: 'Tasbihi da Azkar na Kullum',
      subtitle: 'Carbi na zamani da azkar na Safiya da Yamma ko da babu intanet.',
      todayTotal: 'Jimlar Yau',
      tasbihTitle: 'Carbi (Tasbihi)',
      tapToCount: 'Danna ka ƙidaya',
      rounds: 'Zagaye da aka kammala',
      reset: 'Sake Fara',
      selectDhikr: 'Zaɓi Zikiri',
      dailyAdhkarTitle: 'Azkar na Safiya da Yamma',
      morning: 'Safiya',
      evening: 'Yamma',
      completed: 'An Kammala',
      countOnce: 'Ƙidaya',
      tasbihMode: 'Tasbihi da Azkar',
      asmaMode: 'Sunayen Allah 99',
      searchNamesPlaceholder: 'Nemo Sunayen Allah 99...',
      streakDays: 'Kwanaki a Jere',
      practiceInTasbih: 'Karanta a Carbi',
      memorized: 'An Haddace',
    },
    reels: {
      following: 'Waɗanda Kake Bi',
      forYou: 'Naka',
      uploadReel: 'Ɗora Reel',
      drafts: 'Daftari',
      like: 'So',
      comment: 'Sharhi',
      share: 'Raba',
      report: 'Kai Rahoto',
      captionLabel: 'Bayani da Hashtags (misali #Islam #Diniyya #Tsira)',
      audioTitleLabel: 'Sunan Sauti',
      visibilityLabel: 'Wanda Zai Gani',
      publicVis: 'Kowa',
      followersVis: 'Mabiya Kawai',
      privateVis: 'Sirri',
      publish: 'Wallafa Reel',
      saveDraft: 'Ajiye Daftari',
      noReels: 'Babu reels tukuna. Fara wallafa tunatarwa mai amfani.',
      reply: 'Amsa',
      addReply: 'Rubuta amsa...',
      reportReasonPlaceholder: 'Bayyana dalilin kai rahoto...',
      submitReport: 'Aika Rahoto',
      mute: 'Kashe Sauti',
      unmute: 'Buɗe Sauti',
      tapToPlay: 'Danna don kunnawa',
      deleteReel: 'Goge',
      deleteReelConfirmTitle: 'A goge wannan Reel ɗin?',
      deleteReelConfirmDesc: 'Za a goge wannan reel ɗin da sharhinsa gaba ɗaya.',
      deleting: 'Ana gogewa...',
      switchPlayer: 'Sauya Player',
    },
    social: {
      messagesTitle: 'Saƙonni Kai Tsaye',
      newConversation: 'Sabon Saƙo',
      searchUsersPlaceholder: 'Nemo memba ta suna ko @username...',
      typeMessage: 'Rubuta saƙo...',
      send: 'Aika',
      noConversations: 'Babu tattaunawa tukuna.',
      notificationsTitle: 'Sanarwa',
      markAllRead: 'Alama Duka An Karanta',
      noNotifications: 'Babu sabon sanarwa.',
      editProfile: 'Gyara Asusu',
      saveChanges: 'Ajiye Canji',
      followers: 'Mabiya',
      following: 'Ana Bi',
      likes: 'Likes',
      saved: 'Ajiyayyu',
      blockUser: 'Toshe Mutum',
      unblockUser: 'Cire Toshewa',
      messageUser: 'Saƙo',
      discoverPeople: 'Nemo Mutane',
      suggestedUsers: 'Mutanen da Za a Bi',
      noFollowersYet: 'Babu mabiya tukuna.',
      noFollowingYet: 'Ba ka bin kowa tukuna.',
      scholarsFollowing: 'Malaman da Ake Bi',
    },
    settings: {
      title: 'Saituna da Tsaro',
      languageLabel: 'Harshen Shafi',
      themeLabel: 'Yanayin Fuskantarwa',
      dark: 'Duhu',
      light: 'Haske',
      system: 'Tsarin Na\'ura',
      privacyTitle: 'Saitunan Sirri',
      privateAccount: 'Asusu na Sirri',
      allowDmFrom: 'Bada Izinin Saƙo Daga',
      everyone: 'Kowa',
      followersOnly: 'Mabiya Kawai',
      nobody: 'Ba Kowa Ba',
      pinTitle: 'Lambar Tsaro (PIN 4–8)',
      pinDesc: 'Kare shigar ka da lambar sirri mai lambobi 4–8.',
      enablePin: 'Saita / Sabunta PIN',
      disablePin: 'Kashe Kulle PIN',
      enterNewPin: 'Shigar da PIN mai lambobi 4–8',
      blockedUsersTitle: 'Waɗanda Aka Toshe',
      noBlockedUsers: 'Babu wanda aka toshe.',
      offlineAudioTitle: 'Ajiyar Sauti Ba Tare da Intanet Ba',
      offlineAudioDesc: 'Ajiye sauti kai tsaye a wayarka yayin da kake sauraro domin sake ji ko da babu intanet.',
      autoSaveOfflineLabel: 'Ajiye Sauti Kai Tsaye Yayin Sauraro (Offline)',
      autoSaveOfflineHint: 'Duk sautin da ka kunna zai rinka ajiyuwa a wayarka don sauraro ba tare da data ba.',
      savedAudiosCount: 'Waɗanda aka ajiye a waya',
      clearOfflineCache: 'Share Duka Ajiyayyun Sauti',
      offlineSavedSectionTitle: 'Sautin da Aka Ajiye a Wannan Waya (Offline)',
      offlineDownloadSectionTitle: 'Sautin da Za a Iya Sauke',
      noOfflineSavedYet: 'Ba a ajiye wani sauti offline tukuna ba. Kunna Auto-Save a Saituna ko danna Ajiye Offline.',
      accountTitle: 'Sabunta Asusu da Kalmar Sirri (Password)',
      accountDesc: 'Sabunta bayanan asusunka ko ka saita password domin ka riƙa shiga da Gmail da password a kowane lokaci.',
      signedInAs: 'Gmail / Email ɗinka',
      newPasswordLabel: 'Sabuwar Kalmar Sirri (Password)',
      updatePasswordBtn: 'Sabunta Password',
      editProfileBtn: 'Sabunta Bayanan Asusu (Profile)',
      accountUpdateTip: 'Za ka iya sabunta sunanka, @username, hoto, da password a kowane lokaci.',
    },
    admin: {
      title: 'Sashen Gudanarwa (Admin)',
      dashboard: 'Dashboard',
      content: 'Abubuwan Ciki',
      users: 'Masu Amfani',
      admins: 'Masu Gudanarwa',
      addAdmin: 'Ƙara Admin',
      moderation: 'Daidaitawa',
      broadcasts: 'Watsa Saƙo',
      settings: 'Saituna',
      logs: 'Rajistar Ayyuka',
      maintenanceMode: 'Yanayin Gyara',
      totalUsers: 'Jimlar Masu Amfani',
      totalVideos: 'Jimlar Bidiyo',
      totalAudios: 'Jimlar Sauti',
      totalLikes: 'Jimlar Likes',
      totalReels: 'Jimlar Reels',
      pendingReports: 'Rahotanni Masu Jira',
    },
  },
  ar: {
    brandName: 'هانير تسيرا',
    tagline: 'الهداية لحياة أفضل',
    nav: {
      home: 'الرئيسية',
      quran: 'قراءة القرآن',
      scholars: 'العلماء',
      audios: 'الصوتيات',
      videos: 'المرئيات',
      reels: 'المقاطع',
      explore: 'استكشف',
      adhkar: 'التسبيح والأذكار',
      bookmarks: 'المحفوظات',
      downloads: 'التنزيلات',
      messages: 'الرسائل',
      notifications: 'الإشعارات',
      profile: 'الملف الشخصي',
      settings: 'الإعدادات',
      help: 'المساعدة والدعم',
      about: 'حول المنصة',
      admin: 'لوحة الإدارة',
      upload: 'رفع مقطع',
      installApp: 'تثبيت التطبيق',
      signIn: 'تسجيل الدخول',
      signOut: 'تسجيل الخروج',
    },
    auth: {
      signInWithGoogle: 'المتابعة باستخدام Google',
      signInRequiredTitle: 'تسجيل الدخول إلى هانير تسيرا',
      signInRequiredDesc:
        'التصفح العام متاح للجميع. اختر تسجيل الدخول عبر Google أو أنشئ حساباً ببريد Gmail وكلمة المرور للإعجاب والتعليق ومتابعة العلماء والمراسلة.',
      cancel: 'إلغاء',
      continuingWithGoogle: 'جارٍ الاتصال بـ Google...',
      authErrorTitle: 'تنبيه المصادقة',
      retry: 'إعادة المحاولة',
      suspendedTitle: 'تم تعليق الحساب',
      suspendedReasonLabel: 'السبب',
      maintenanceTitle: 'صيانة مجدولة',
      adminAccessBtn: 'دخول المشرفين',
      pinLockTitle: 'مطلوب رمز الأمان PIN',
      pinLockDesc: 'أدخل رمز الحماية المكوّن من ٤ إلى ٨ أرقام للمتابعة.',
      pinUnlockBtn: 'فتح القفل',
      pinForgotBtn: 'نسيت الرمز؟ تعطيل قفل PIN',
      pinInvalid: 'رمز PIN غير صحيح. حاول مرة أخرى.',
      offlineTitle: 'أنت غير متصل بالإنترنت',
      offlineDesc: 'اتصل بالإنترنت لتصفح الدروس الصوتية والمرئية والمقاطع الدعوية.',
      offlineModeBanner: 'وضع عدم الاتصال: التسبيح والأذكار والملاحظات المحفوظة متاحة.',
      orContinueWith: 'أو عبر البريد الإلكتروني وكلمة المرور',
      tabSignIn: 'تسجيل الدخول',
      tabCreateAccount: 'إنشاء حساب',
      fullNameLabel: 'الاسم الكامل',
      fullNamePlaceholder: 'أدخل اسمك الكامل',
      emailLabel: 'البريد الإلكتروني / Gmail',
      emailPlaceholder: 'example@gmail.com',
      passwordLabel: 'كلمة المرور',
      passwordPlaceholder: '٦ أحرف على الأقل',
      confirmPasswordLabel: 'تأكيد كلمة المرور',
      signInWithEmailBtn: 'دخول بالبريد وكلمة المرور',
      createAccountBtn: 'إنشاء حساب جديد',
      signingInEmail: 'جارٍ الدخول...',
      creatingAccount: 'جارٍ إنشاء الحساب...',
      forgotPassword: 'نسيت كلمة المرور؟',
      backToSignIn: 'العودة لتسجيل الدخول',
      sendResetBtn: 'إرسال رابط الاستعادة',
      resetSentMsg: 'تم إرسال رابط إعادة التعيين إلى بريدك الإلكتروني.',
      verifyEmailNotice: 'تم إنشاء الحساب! يرجى التحقق من بريدك الإلكتروني وتأكيد الرابط قبل تسجيل الدخول.',
      passwordMismatch: 'كلمتا المرور غير متطابقتين.',
      passwordTooShort: 'يجب أن تكون كلمة المرور ٦ أحرف على الأقل.',
      invalidEmail: 'يرجى إدخال بريد إلكتروني صحيح.',
      fullNameRequired: 'يرجى إدخال اسمك الكامل.',
      recoveryTitle: 'تعيين كلمة مرور جديدة',
      recoveryDesc: 'أدخل كلمة مرور جديدة لإكمال تحديث حسابك.',
      saveNewPasswordBtn: 'تحديث كلمة المرور',
      passwordUpdatedMsg: 'تم تحديث كلمة المرور بنجاح.',
      showPassword: 'إظهار',
      hidePassword: 'إخفاء',
    },
    home: {
      welcomeHeadline: 'إعلام دعوي إسلامي موثوق',
      welcomeSub:
        'استمع إلى العلماء الموثوقين، وشاهد المحاضرات، واستكشف قوائم التشغيل، وشارك المقاطع الدعوية القصيرة النافعة.',
      watchNow: 'شاهد المرئيات',
      exploreLibrary: 'تصفح الصوتيات',
      announcements: 'الإعلانات',
      featuredScholars: 'أبرز العلماء',
      featuredAudios: 'صوتيات مختارة',
      latestVideos: 'أحدث المرئيات',
      trendingReels: 'مقاطع رائجة',
      categories: 'التصنيفات',
      playlists: 'قوائم التشغيل',
      seeAll: 'عرض الكل',
      searchPlaceholder: 'ابحث عن العلماء، الدروس، الصوتيات، المرئيات، أو المقاطع...',
      noContentTitle: 'المكتبة جاهزة للمحتوى',
      noContentDesc:
        'تم ربط قاعدة بيانات Supabase بنجاح. يمكن للمشرفين إضافة العلماء والصوتيات والمرئيات واللافتات من لوحة الإدارة.',
      continueListening: 'متابعة الاستماع',
    },
    scholars: {
      title: 'مكتبة العلماء والدعاة',
      subtitle: 'تعرّف على العلماء المعتمدين وسيرهم الذاتية وسلاسلهم الصوتية والمرئية.',
      searchPlaceholder: 'ابحث عن عالم بالاسم أو البلد...',
      allLanguages: 'جميع اللغات',
      sortFeatured: 'المميزون',
      sortFollowers: 'الأكثر متابعة',
      sortName: 'الاسم (أ–ي)',
      follow: 'متابعة',
      following: 'متابَع',
      biography: 'السيرة الذاتية',
      audios: 'الصوتيات',
      videos: 'المرئيات',
      reels: 'مقاطع ذات صلة',
      followers: 'المتابعون',
      noScholars: 'لا يوجد علماء منشورون حالياً.',
      backToScholars: 'العودة إلى العلماء',
      shareScholar: 'مشاركة',
      linkCopied: 'تم النسخ!',
      readMore: 'اقرأ السيرة كاملة',
      showLess: 'عرض أقل',
      books: 'الكتب',
      allBooks: 'كل الكتب',
      backToBooks: 'العودة إلى الكتب',
      playAll: 'تشغيل الكل',
      otherAudios: 'دروس أخرى',
      lessonsCount: 'دروس',
      noBooks: 'لا توجد كتب بعد.',
      close: 'إغلاق',
    },
    media: {
      audiosTitle: 'المكتبة الصوتية',
      videosTitle: 'مكتبة المرئيات',
      allTab: 'الكل',
      featuredTab: 'المميزة',
      playlistsTab: 'قوائم التشغيل',
      recentlyPlayedTab: 'المشغّلة مؤخراً',
      favoritesTab: 'المفضلة',
      allCategories: 'كل التصنيفات',
      play: 'تشغيل',
      pause: 'إيقاف مؤقت',
      download: 'تنزيل',
      bookmark: 'حفظ',
      bookmarked: 'محفوظ',
      favorite: 'مفضلة',
      addToPlaylist: 'إضافة إلى قائمة',
      speed: 'السرعة',
      shuffle: 'عشوائي',
      repeat: 'تكرار',
      repeatOff: 'إيقاف',
      repeatAll: 'الكل',
      repeatOne: 'واحد',
      queue: 'قائمة الانتظار',
      comments: 'التعليقات',
      writeComment: 'اكتب تعليقاً نافعاً...',
      post: 'نشر',
      noAudios: 'لا توجد صوتيات متاحة حالياً.',
      noVideos: 'لا توجد مرئيات متاحة حالياً.',
      createPlaylist: 'إنشاء قائمة تشغيل',
      playlistTitlePlaceholder: 'عنوان القائمة الجديدة...',
      sleepTimer: 'مؤقت النوم',
      sleepOff: 'إيقاف',
      studyNotes: 'ملاحظات الدرس',
      studyNotesPlaceholder: 'دوّن الفوائد والآيات والأحاديث المستفادة من هذا الدرس...',
      notesSaved: 'محفوظ على جهازك',
      share: 'مشاركة',
      linkCopied: 'تم نسخ الرابط!',
      booksSubtitle: 'اختر كتاباً لعرض دروسه الصوتية والشيخ المسؤول عنه.',
      chooseBookPrompt: 'اختر كتاباً',
      saveOffline: 'حفظ بدون إنترنت',
      savedOffline: 'محفوظ للاستماع',
      savingOffline: 'جارٍ الحفظ...',
      playbackFailed: 'تعذر تشغيل الصوت. اضغط لإعادة المحاولة.',
      retryPlayback: 'إعادة المحاولة',
      buffering: 'جارٍ تحميل الصوت...',
      allAudiosLabel: 'الكتب',
    },
    adhkar: {
      title: 'التسبيح والأذكار اليومية',
      subtitle: 'مسبحة رقمية تعمل دون إنترنت مع أذكار الصباح والمساء المأثورة.',
      todayTotal: 'مجموع اليوم',
      tasbihTitle: 'المسبحة الرقمية',
      tapToCount: 'اضغط للتسبيح',
      rounds: 'الدورات المكتملة',
      reset: 'إعادة ضبط',
      selectDhikr: 'اختر الذكر',
      dailyAdhkarTitle: 'أذكار الصباح والمساء',
      morning: 'الصباح',
      evening: 'المساء',
      completed: 'تم بحمد الله',
      countOnce: 'تسبيح',
      tasbihMode: 'التسبيح والأذكار',
      asmaMode: 'أسماء الله الحسنى',
      searchNamesPlaceholder: 'ابحث في أسماء الله الحسنى...',
      streakDays: 'أيام متواصلة',
      practiceInTasbih: 'سبّح بهذا الاسم',
      memorized: 'تم الحفظ',
    },
    reels: {
      following: 'أتابعهم',
      forYou: 'لك',
      uploadReel: 'رفع مقطع',
      drafts: 'المسودات',
      like: 'إعجاب',
      comment: 'تعليق',
      share: 'مشاركة',
      report: 'إبلاغ',
      captionLabel: 'الوصف والوسوم (مثل #Islam #Diniyya)',
      audioTitleLabel: 'اسم الصوت',
      visibilityLabel: 'الخصوصية',
      publicVis: 'عام',
      followersVis: 'المتابعون فقط',
      privateVis: 'خاص',
      publish: 'نشر المقطع',
      saveDraft: 'حفظ كمسودة',
      noReels: 'لا توجد مقاطع منشورة بعد. كن أول من يشارك تذكيراً نافعاً.',
      reply: 'رد',
      addReply: 'اكتب رداً...',
      reportReasonPlaceholder: 'اذكر سبب الإبلاغ عن هذا المقطع...',
      submitReport: 'إرسال البلاغ',
      mute: 'كتم الصوت',
      unmute: 'تشغيل الصوت',
      tapToPlay: 'اضغط للتشغيل',
      deleteReel: 'حذف',
      deleteReelConfirmTitle: 'حذف هذا المقطع؟',
      deleteReelConfirmDesc: 'سيتم حذف المقطع وتعليقاته نهائياً.',
      deleting: 'جارٍ الحذف...',
      switchPlayer: 'تبديل المشغّل',
    },
    social: {
      messagesTitle: 'الرسائل المباشرة',
      newConversation: 'رسالة جديدة',
      searchUsersPlaceholder: 'ابحث عن الأعضاء بالاسم أو المعرّف...',
      typeMessage: 'اكتب رسالة...',
      send: 'إرسال',
      noConversations: 'لا توجد محادثات بعد.',
      notificationsTitle: 'الإشعارات',
      markAllRead: 'تحديد الكل كمقروء',
      noNotifications: 'لا توجد إشعارات جديدة.',
      editProfile: 'تعديل الملف',
      saveChanges: 'حفظ التغييرات',
      followers: 'متابعون',
      following: 'يتابع',
      likes: 'إعجابات',
      saved: 'المحفوظات',
      blockUser: 'حظر المستخدم',
      unblockUser: 'إلغاء الحظر',
      messageUser: 'مراسلة',
      discoverPeople: 'اكتشف أشخاصاً',
      suggestedUsers: 'مقترحون للمتابعة',
      noFollowersYet: 'لا يوجد متابعون بعد.',
      noFollowingYet: 'لا تتابع أحداً بعد.',
      scholarsFollowing: 'العلماء المتابَعون',
    },
    settings: {
      title: 'الإعدادات والتفضيلات',
      languageLabel: 'لغة الواجهة',
      themeLabel: 'المظهر',
      dark: 'داكن',
      light: 'فاتح',
      system: 'النظام',
      privacyTitle: 'إعدادات الخصوصية',
      privateAccount: 'حساب خاص',
      allowDmFrom: 'السماح بالرسائل المباشرة من',
      everyone: 'الجميع',
      followersOnly: 'المتابعون فقط',
      nobody: 'لا أحد',
      pinTitle: 'رمز قفل التطبيق (٤–٨ أرقام)',
      pinDesc: 'احمِ حسابك برمز أمان مشفّر في قاعدة البيانات.',
      enablePin: 'تعيين / تحديث الرمز',
      disablePin: 'تعطيل قفل الرمز',
      enterNewPin: 'أدخل ٤–٨ أرقام',
      blockedUsersTitle: 'الحسابات المحظورة',
      noBlockedUsers: 'لا توجد حسابات محظورة.',
      offlineAudioTitle: 'حفظ الصوتيات للاستماع دون إنترنت',
      offlineAudioDesc: 'احفظ الدروس تلقائياً على جهازك أثناء تشغيلها لتتمكن من سماعها لاحقاً دون اتصال.',
      autoSaveOfflineLabel: 'الحفظ التلقائي للصوتيات أثناء التشغيل',
      autoSaveOfflineHint: 'سيتم تخزين الدروس التي تشغّلها محلياً للاستماع دون إنترنت.',
      savedAudiosCount: 'محفوظة على الجهاز',
      clearOfflineCache: 'مسح جميع الصوتيات المحفوظة',
      offlineSavedSectionTitle: 'الصوتيات المحفوظة على هذا الجهاز',
      offlineDownloadSectionTitle: 'مكتبة الصوتيات القابلة للتنزيل',
      noOfflineSavedYet: 'لا توجد صوتيات محفوظة بعد. فعّل الحفظ التلقائي من الإعدادات أو اضغط حفظ بدون إنترنت.',
      accountTitle: 'تحديث الحساب وكلمة المرور',
      accountDesc: 'حدّث بيانات حسابك أو أضف/غيّر كلمة المرور للدخول ببريد Gmail وكلمة المرور في أي وقت.',
      signedInAs: 'البريد الإلكتروني',
      newPasswordLabel: 'كلمة المرور الجديدة',
      updatePasswordBtn: 'تحديث كلمة المرور',
      editProfileBtn: 'تحديث الملف الشخصي',
      accountUpdateTip: 'يمكنك تحديث اسمك ومعرّفك وصورتك وكلمة المرور في أي وقت.',
    },
    admin: {
      title: 'لوحة تحكم الإدارة',
      dashboard: 'لوحة المعلومات',
      content: 'المكتبة الإسلامية',
      users: 'المستخدمون',
      admins: 'المشرفون',
      addAdmin: 'إضافة مشرف',
      moderation: 'الإشراف والبلاغات',
      broadcasts: 'البث والإشعارات',
      settings: 'الإعدادات',
      logs: 'سجل النشاط',
      maintenanceMode: 'وضع الصيانة',
      totalUsers: 'إجمالي المستخدمين',
      totalVideos: 'إجمالي المرئيات',
      totalAudios: 'إجمالي الصوتيات',
      totalLikes: 'إجمالي الإعجابات',
      totalReels: 'إجمالي المقاطع',
      pendingReports: 'بلاغات معلّقة',
    },
  },
};
