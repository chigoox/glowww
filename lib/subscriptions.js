/**
 * User Subscription and Tier Management Service
 * Handles subscription tiers, limits, and usage tracking
 */

import { db, doc, getDoc, updateDoc, increment, serverTimestamp } from '#firestore';

/**
 * Subscription Tiers
 */
export const SUBSCRIPTION_TIERS = {
  FREE: 'free',
  PRO: 'pro',
  BUSINESS: 'business',
  ADMIN: 'admin' // Hidden tier - manually set in Firebase
};

/**
 * Default limits for each tier
 */
export const TIER_LIMITS = {
  [SUBSCRIPTION_TIERS.FREE]: {
    maxStorage: 100 * 1024 * 1024, // 100MB
    maxImages: 20,
    maxVideos: 5,
    maxSites: 1,
    maxImageSize: 2 * 1024 * 1024, // 2MB
    maxVideoSize: 10 * 1024 * 1024, // 10MB
    features: {
      bulkOperations: false,
      advancedEditor: false,
      prioritySupport: false,
      customDomains: false,
      analytics: false
    }
  },
  [SUBSCRIPTION_TIERS.PRO]: {
    maxStorage: 10 * 1024 * 1024 * 1024, // 10GB
    maxImages: -1, // Unlimited
    maxVideos: -1, // Unlimited
    maxSites: -1, // Unlimited
    maxImageSize: 10 * 1024 * 1024, // 10MB
    maxVideoSize: 100 * 1024 * 1024, // 100MB
    features: {
      bulkOperations: true,
      advancedEditor: true,
      prioritySupport: true,
      customDomains: true,
      analytics: true
    }
  },
  [SUBSCRIPTION_TIERS.ADMIN]: {
    maxStorage: -1, // Unlimited
    maxImages: -1, // Unlimited
    maxVideos: -1, // Unlimited
    maxSites: -1, // Unlimited
    maxImageSize: -1, // Unlimited
    maxVideoSize: -1, // Unlimited
    features: {
      bulkOperations: true,
      advancedEditor: true,
      prioritySupport: true,
      customDomains: true,
      analytics: true,
      adminPanel: true,
      userManagement: true,
      systemSettings: true,
      fullAccess: true
    }
  }
};

TIER_LIMITS[SUBSCRIPTION_TIERS.BUSINESS] = TIER_LIMITS[SUBSCRIPTION_TIERS.PRO];

// The plan an account is on. Older accounts keep it under other names.
export const planOf = (account) => {
  const names = [account.subscriptionTier, account.tier, account.subscription?.plan].filter(Boolean);
  const tier = names.includes(SUBSCRIPTION_TIERS.ADMIN) ? SUBSCRIPTION_TIERS.ADMIN : names[0] || SUBSCRIPTION_TIERS.FREE;
  const limits = TIER_LIMITS[tier] || TIER_LIMITS[SUBSCRIPTION_TIERS.FREE];
  const usage = { storageUsed: 0, imageCount: 0, videoCount: 0, sitesCount: 0, ...account.usage };
  if (tier === SUBSCRIPTION_TIERS.ADMIN) usage.sitesCount = -1;
  return { tier, limits, usage, subscriptionExpiry: account.subscriptionExpiry || null, features: limits.features };
};

/**
 * Get user's subscription data. Only reads: plans are written by the server.
 */
export const getUserSubscription = async (userId) => {
  const account = (await getDoc(doc(db, 'users', userId))).data();
  if (!account) throw new Error('User not found');
  return planOf(account);
};

/**
 * Check if user can perform an action based on their tier limits
 */
export const checkUserLimits = async (userId, action, data = {}) => {
  try {
    const subscription = await getUserSubscription(userId);
    const { limits, usage, tier } = subscription;

    switch (action) {
      case 'upload_file':
        const { fileType, fileSize } = data;
        
        // Admins have unlimited everything
        if (tier === SUBSCRIPTION_TIERS.ADMIN) {
          return { allowed: true };
        }
        
        // Check storage limit
        if (usage.storageUsed + fileSize > limits.maxStorage) {
          return {
            allowed: false,
            reason: 'storage_exceeded',
            message: `Storage limit exceeded. ${tier === SUBSCRIPTION_TIERS.FREE ? 'Upgrade to Pro for 10GB storage.' : 'Contact support for additional storage.'}`,
            upgradeRequired: tier === SUBSCRIPTION_TIERS.FREE
          };
        }
        
        // Check file size limit
        const maxFileSize = fileType === 'image' ? limits.maxImageSize : limits.maxVideoSize;
        if (fileSize > maxFileSize) {
          return {
            allowed: false,
            reason: 'file_size_exceeded',
            message: `File too large. ${fileType === 'image' ? 'Images' : 'Videos'} must be under ${(maxFileSize / 1024 / 1024).toFixed(0)}MB${tier === SUBSCRIPTION_TIERS.FREE ? '. Upgrade to Pro for larger files.' : '.'}`,
            upgradeRequired: tier === SUBSCRIPTION_TIERS.FREE
          };
        }
        
        // Check file count limits
        if (fileType === 'image' && limits.maxImages !== -1 && usage.imageCount >= limits.maxImages) {
          return {
            allowed: false,
            reason: 'file_count_exceeded',
            message: `Image limit reached (${limits.maxImages}). Upgrade to Pro for unlimited images.`,
            upgradeRequired: true
          };
        }
        
        if (fileType === 'video' && limits.maxVideos !== -1 && usage.videoCount >= limits.maxVideos) {
          return {
            allowed: false,
            reason: 'file_count_exceeded',
            message: `Video limit reached (${limits.maxVideos}). Upgrade to Pro for unlimited videos.`,
            upgradeRequired: true
          };
        }
        
        return { allowed: true };

      case 'use_feature':
        const { feature } = data;
        
        // Admins have access to all features
        if (tier === SUBSCRIPTION_TIERS.ADMIN) {
          return { allowed: true };
        }
        
        if (!limits.features[feature]) {
          return {
            allowed: false,
            reason: 'feature_restricted',
            message: `${feature} is a Pro feature. Upgrade to access advanced features.`,
            upgradeRequired: true
          };
        }
        return { allowed: true };

      default:
        return { allowed: true };
    }
  } catch (error) {
    console.error('Error checking user limits:', error);
    // Allow action if we can't check limits (fail-open for better UX)
    return { allowed: true };
  }
};

/**
 * Update user usage after successful action
 * Supports both action-based updates and direct usage updates
 */
export const updateUserUsage = async (userId, actionOrUsageData, data = {}) => {
  try {
    const userRef = doc(db, 'users', userId);
    
    // Check if first parameter is a usage object (new format from MediaLibrary)
  if (typeof actionOrUsageData === 'object' && actionOrUsageData !== null) {
      const usageUpdates = actionOrUsageData;
      const updates = {
        'usage.lastUpdated': serverTimestamp()
      };
      
      // Handle storage changes
      if (usageUpdates.storageUsed !== undefined) {
        updates['usage.storageUsed'] = increment(usageUpdates.storageUsed);
      }
      
      // Handle image count changes
      if (usageUpdates.imageCount !== undefined) {
        updates['usage.imageCount'] = increment(usageUpdates.imageCount);
      }
      
      // Handle video count changes
      if (usageUpdates.videoCount !== undefined) {
        updates['usage.videoCount'] = increment(usageUpdates.videoCount);
      }
      
      await updateDoc(userRef, updates);
      return;
    }
    
    // Handle action-based updates (legacy format)
  const action = actionOrUsageData;
    switch (action) {
      case 'file_uploaded':
        const { fileType, fileSize } = data;
        const updates = {
          'usage.storageUsed': increment(fileSize),
          'usage.lastUpdated': serverTimestamp()
        };
        
        if (fileType === 'image') {
          updates['usage.imageCount'] = increment(1);
        } else if (fileType === 'video') {
          updates['usage.videoCount'] = increment(1);
        }
        
        await updateDoc(userRef, updates);
        break;

      case 'file_deleted':
        const { fileType: deletedFileType, fileSize: deletedFileSize } = data;
        const deleteUpdates = {
          'usage.storageUsed': increment(-deletedFileSize),
          'usage.lastUpdated': serverTimestamp()
        };
        
        if (deletedFileType === 'image') {
          deleteUpdates['usage.imageCount'] = increment(-1);
        } else if (deletedFileType === 'video') {
          deleteUpdates['usage.videoCount'] = increment(-1);
        }
        
        await updateDoc(userRef, deleteUpdates);
        break;
    }
  } catch (error) {
    console.error('Error updating user usage:', error);
    // Don't throw - usage tracking shouldn't block functionality
  }
};

/**
 * Get usage percentage for display
 */
export const getUsagePercentage = (used, limit) => {
  if (limit === -1) return 0; // Unlimited
  return Math.min((used / limit) * 100, 100);
};

/**
 * Format storage size for display
 */
export const formatStorageSize = (bytes) => {
  if (bytes === 0) return '0 B';
  if (bytes === -1) return 'Unlimited';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

/**
 * Get upgrade benefits for display
 */
export const getUpgradeBenefits = () => [
  '10GB Cloud Storage (100x more)',
  'Unlimited Images & Videos', 
  'Unlimited Websites',
  'Larger File Uploads (10MB images, 100MB videos)',
  'Bulk Operations & Advanced Editor',
  'Priority Support',
  'Custom Domains',
  'Advanced Analytics'
];

/**
 * Check if user is an admin
 */
export const isUserAdmin = async (userId) => {
  try {
    const subscription = await getUserSubscription(userId);
    return subscription.tier === SUBSCRIPTION_TIERS.ADMIN;
  } catch (error) {
    console.error('Error checking admin status:', error);
    return false;
  }
};
