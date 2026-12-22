/**
 * Template Marketplace API Endpoints
 * Handles all template marketplace operations with authentication
 */

import { NextResponse } from 'next/server';
import { 
  saveTemplate, 
  getTemplates, 
  getTemplatesByIds,
  rateTemplate, 
  addTemplateComment, 
  trackTemplateUsage,
  getQualityTemplatesForAI,
  updateTemplateMarketplace
} from '../../../lib/templateMarketplace';
import { db, doc, getDoc } from '@/lib/serverFirestore';
import { requireAuth } from '@/lib/apiAuth';
import { isAdminUser, isDocId, readJson, refuse, requireUser } from '@/lib/routeGuard';
import { makerName, publicTemplate } from '@/lib/publicTemplate';

/**
 * GET /api/templates - Get templates with filtering
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    switch (action) {
      case 'list':
        return await handleGetTemplates(request);
      case 'by-ids':
        return await handleGetTemplatesByIds(request);
      case 'quality':
        return await handleGetQualityTemplates(request);
      case 'track-view':
        return await handleTrackView(request);
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Template API Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * POST /api/templates - Handle POST requests
 */
export async function POST(request) {
  try {
    const { user, response } = await requireUser(request);
    if (response) return response;
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    switch (action) {
      case 'save':
        return await handleSaveTemplate(request, user);
      case 'rate':
        return await handleRateTemplate(request, user);
      case 'comment':
        return await handleAddComment(request, user);
      case 'track-usage':
        return await handleTrackUsage(request);
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Template API Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * PUT /api/templates - Handle PUT requests
 */
export async function PUT(request) {
  try {
    const { user, response } = await requireUser(request);
    if (response) return response;
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    switch (action) {
      case 'update':
        return await handleUpdateTemplate(request, user);
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Template API Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * Get templates with filtering
 */
async function handleGetTemplates(request) {
  const { searchParams } = new URL(request.url);
  const { user: viewer } = await requireAuth(request);
  
  const category = searchParams.get('category');
  const type = searchParams.get('type');
  const userId = searchParams.get('userId');
  const onlyQuality = searchParams.get('onlyQuality') === 'true';
  const onlyFeatured = searchParams.get('onlyFeatured') === 'true';
  const searchQuery = searchParams.get('searchQuery');
  const sortBy = searchParams.get('sortBy') || 'newest';
  const limitCount = Math.min(Math.max(parseInt(searchParams.get('limit'), 10) || 20, 1), 50);
  const cursor = searchParams.get('cursor');

  const options = {
    category,
    type,
    userId,
    onlyQuality,
    onlyFeatured,
    searchQuery,
    sortBy,
    limitCount,
    lastDoc: isDocId(cursor) ? await getDoc(doc(db, 'pageTemplates', cursor)) : null
  };

  const result = await getTemplates(options);
  
  if (result.success) {
    return NextResponse.json({
      success: true,
      templates: result.templates.map((template) => publicTemplate(template, viewer?.uid)).filter(Boolean),
      nextCursor: result.lastDoc?.id || null
    });
  }

  return NextResponse.json(result, { status: 500 });
}

// The ones this viewer may see, in the order asked for
async function handleGetTemplatesByIds(request) {
  const ids = (new URL(request.url).searchParams.get('ids') || '').split(',').filter(isDocId).slice(0, 30);
  const { user: viewer } = await requireAuth(request);
  const { templates } = await getTemplatesByIds(ids);
  return NextResponse.json({ success: true, templates: templates.map((template) => publicTemplate(template, viewer?.uid)).filter(Boolean) });
}

/**
 * Get quality templates for AI usage
 */
async function handleGetQualityTemplates(request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');
  
  const result = await getQualityTemplatesForAI(category);
  
  if (result.success) {
    return NextResponse.json({
      success: true,
      templates: result.templates.filter((template) => publicTemplate(template)).map(template => ({
        id: template.id,
        name: template.name,
        category: template.category,
        tags: template.tags,
        thumbnail: template.thumbnail,
        jsonData: template.jsonData,
        aiMetadata: template.aiMetadata,
        qualityScore: template.qualityScore,
        averageRating: template.averageRating,
        totalRatings: template.totalRatings
      }))
    });
  }

  return NextResponse.json(result, { status: 500 });
}

/**
 * Save new template
 */
async function handleSaveTemplate(request, user) {

  const body = await readJson(request);
  const {
    name,
    description,
    category,
    tags,
    jsonData,
    thumbnail,
    previewImages,
    type,
    price,
    isListed,
    aiMetadata
  } = body;

  // Validation
  if (!name || !description || !category || !jsonData) {
    return NextResponse.json({ 
      error: 'Missing required fields: name, description, category, jsonData' 
    }, { status: 400 });
  }

  const templateData = {
    name: name.trim(),
    description: description.trim(),
    category,
    tags: Array.isArray(tags) ? tags : [],
    jsonData,
    thumbnail,
    previewImages: Array.isArray(previewImages) ? previewImages : [],
    createdBy: user.uid,
    creatorDisplayName: await makerName(user.uid),
    type: type || 'free',
    price: parseFloat(price) || 0,
    isListed: Boolean(isListed),
    aiMetadata: aiMetadata || {}
  };

  const result = await saveTemplate(templateData);
  
  if (result.success) {
    return NextResponse.json({
      success: true,
      templateId: result.id,
      message: 'Template saved successfully'
    }, { status: 201 });
  }

  return NextResponse.json(result, { status: 500 });
}

/**
 * Rate template
 */
async function handleRateTemplate(request, user) {

  const body = await readJson(request);
  const { templateId, rating, comment } = body;

  // Validation
  if (!templateId || !rating || rating < 1 || rating > 5) {
    return NextResponse.json({ 
      error: 'Template ID and valid rating (1-5) required' 
    }, { status: 400 });
  }

  const result = await rateTemplate(
    templateId, 
    user.uid, 
    parseInt(rating), 
    comment || ''
  );
  
  if (result.success) {
    return NextResponse.json({
      success: true,
      qualityScore: result.qualityScore,
      message: 'Rating submitted successfully'
    });
  }

  return NextResponse.json(result, { status: 500 });
}

/**
 * Add comment to template
 */
async function handleAddComment(request, user) {

  const body = await readJson(request);
  const { templateId, comment } = body;

  // Validation
  if (!templateId || !comment || comment.trim().length === 0) {
    return NextResponse.json({ 
      error: 'Template ID and comment required' 
    }, { status: 400 });
  }

  if (comment.length > 500) {
    return NextResponse.json({ 
      error: 'Comment too long (max 500 characters)' 
    }, { status: 400 });
  }

  const result = await addTemplateComment(
    templateId,
    user.uid,
    await makerName(user.uid),
    comment
  );
  
  if (result.success) {
    return NextResponse.json({
      success: true,
      comment: result.comment,
      message: 'Comment added successfully'
    }, { status: 201 });
  }

  return NextResponse.json(result, { status: 500 });
}

/**
 * Track template usage
 */
async function handleTrackUsage(request) {
  const body = await readJson(request);
  const { templateId, actionType = 'usage' } = body;

  if (!templateId) {
    return NextResponse.json({ error: 'Template ID required' }, { status: 400 });
  }

  const validActions = ['usage', 'download', 'view'];
  if (!validActions.includes(actionType)) {
    return NextResponse.json({ error: 'Invalid action type' }, { status: 400 });
  }

  const result = await trackTemplateUsage(templateId, actionType);
  
  if (result.success) {
    return NextResponse.json({
      success: true,
      message: 'Usage tracked successfully'
    });
  }

  return NextResponse.json(result, { status: 500 });
}

/**
 * Track template view
 */
async function handleTrackView(request) {
  const { response } = await requireUser(request);
  if (response) return response;

  const { searchParams } = new URL(request.url);
  const templateId = searchParams.get('templateId');

  if (!templateId) {
    return NextResponse.json({ error: 'Template ID required' }, { status: 400 });
  }

  const result = await trackTemplateUsage(templateId, 'view');
  
  if (result.success) {
    return NextResponse.json({
      success: true,
      message: 'View tracked successfully'
    });
  }

  return NextResponse.json(result, { status: 500 });
}

/**
 * Update template marketplace settings
 */
async function handleUpdateTemplate(request, user) {

  const body = await readJson(request);
  const { templateId, ...updateData } = body;

  if (!templateId) {
    return NextResponse.json({ error: 'Template ID required' }, { status: 400 });
  }

  // Validate price if provided
  if (updateData.price !== undefined) {
    const price = parseFloat(updateData.price);
    if (isNaN(price) || price < 0) {
      return NextResponse.json({ error: 'Invalid price' }, { status: 400 });
    }
    updateData.price = price;
  }

  const template = isDocId(templateId) ? await getDoc(doc(db, 'pageTemplates', templateId)) : null;
  if (!template?.exists()) return refuse('NOT_FOUND', 'Template not found');
  if (template.data().createdBy !== user.uid && !(await isAdminUser(user))) {
    return refuse('FORBIDDEN_TEMPLATE', 'This template belongs to someone else');
  }

  const result = await updateTemplateMarketplace(templateId, updateData);
  
  if (result.success) {
    return NextResponse.json({
      success: true,
      message: 'Template updated successfully'
    });
  }

  return NextResponse.json(result, { status: 500 });
}