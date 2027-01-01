const API_BASE = window.location.port === '8000' ? window.location.origin : 'http://localhost:8000';

let profileId = null;

async function apiRequest(url, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const config = {
        ...options,
        signal: controller.signal,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
    };

    try {
        const res = await fetch(`${API_BASE}${url}`, config);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.detail || data.message || `Request failed (${res.status})`);
        }
        return data;
    } catch (err) {
        if (err.name === 'AbortError') {
            throw new Error('Request timed out');
        }
        throw err;
    } finally {
        clearTimeout(timeout);
    }
}

const api = {
    async createProfile(profile) {
        return apiRequest('/api/profile', {
            method: 'POST',
            body: JSON.stringify(profile),
        });
    },

    async getProfile(id) {
        return apiRequest(`/api/profile/${id}`);
    },

    async updateProfile(id, profile) {
        return apiRequest(`/api/profile/${id}`, {
            method: 'PUT',
            body: JSON.stringify(profile),
        });
    },

    async updateAbout(id, about) {
        return apiRequest(`/api/profile/${id}/about`, {
            method: 'PUT',
            body: JSON.stringify(about),
        });
    },

    async updateSocial(id, social) {
        return apiRequest(`/api/profile/${id}/social`, {
            method: 'PUT',
            body: JSON.stringify(social),
        });
    },

    async updateGitHubSettings(id, settings) {
        return apiRequest(`/api/profile/${id}/github-settings`, {
            method: 'PUT',
            body: JSON.stringify(settings),
        });
    },

    async getTechStack(id) {
        return apiRequest(`/api/tech-stack/${id}`);
    },

    async addTech(id, tech) {
        return apiRequest(`/api/tech-stack/${id}`, {
            method: 'POST',
            body: JSON.stringify(tech),
        });
    },

    async removeTech(techId) {
        return apiRequest(`/api/tech-stack/${techId}`, {
            method: 'DELETE',
        });
    },

    async getProjects(id) {
        return apiRequest(`/api/projects/${id}`);
    },

    async createProject(id, project) {
        return apiRequest(`/api/projects/${id}`, {
            method: 'POST',
            body: JSON.stringify(project),
        });
    },

    async updateProject(projectId, project) {
        return apiRequest(`/api/projects/${projectId}`, {
            method: 'PUT',
            body: JSON.stringify(project),
        });
    },

    async deleteProject(projectId) {
        return apiRequest(`/api/projects/${projectId}`, {
            method: 'DELETE',
        });
    },

    async getEducation(id) {
        return apiRequest(`/api/education/${id}`);
    },

    async createEducation(id, education) {
        return apiRequest(`/api/education/${id}`, {
            method: 'POST',
            body: JSON.stringify(education),
        });
    },

    async updateEducation(educationId, education) {
        return apiRequest(`/api/education/${educationId}`, {
            method: 'PUT',
            body: JSON.stringify(education),
        });
    },

    async deleteEducation(educationId) {
        return apiRequest(`/api/education/${educationId}`, {
            method: 'DELETE',
        });
    },

    async getExperience(id) {
        return apiRequest(`/api/experience/${id}`);
    },

    async createExperience(id, experience) {
        return apiRequest(`/api/experience/${id}`, {
            method: 'POST',
            body: JSON.stringify(experience),
        });
    },

    async updateExperience(experienceId, experience) {
        return apiRequest(`/api/experience/${experienceId}`, {
            method: 'PUT',
            body: JSON.stringify(experience),
        });
    },

    async deleteExperience(experienceId) {
        return apiRequest(`/api/experience/${experienceId}`, {
            method: 'DELETE',
        });
    },

    async getAchievements(id) {
        return apiRequest(`/api/achievements/${id}`);
    },

    async createAchievement(id, achievement) {
        return apiRequest(`/api/achievements/${id}`, {
            method: 'POST',
            body: JSON.stringify(achievement),
        });
    },

    async updateAchievement(achievementId, achievement) {
        return apiRequest(`/api/achievements/${achievementId}`, {
            method: 'PUT',
            body: JSON.stringify(achievement),
        });
    },

    async deleteAchievement(achievementId) {
        return apiRequest(`/api/achievements/${achievementId}`, {
            method: 'DELETE',
        });
    },

    async generateReadme(data) {
        return apiRequest('/api/readme/generate', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },
};