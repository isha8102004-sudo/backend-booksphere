const Groq = require("groq-sdk");
const Exchange = require("../Exchange/exchangeModel");
const { uploadImg } = require('../../cloudinaryConfig');

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

exports.analyzeBookCondition = async (req, res) => {

    try {

        const { exchangeId, originalPrice } = req.body;

        const exchangeData = await Exchange.findById(exchangeId);

        if (!exchangeData) {
            return res.json({
                success: false,
                message: "Exchange record not found"
            });
        }

        const imageUrl = exchangeData.image;

        if (!imageUrl) {
            return res.json({
                success: false,
                message: "Book image not found"
            });
        }

        const response = await groq.chat.completions.create({
            model: "meta-llama/llama-4-scout-17b-16e-instruct",
            messages: [
                {
                    role: "user",
                    content: [
                        {
                            type: "text",
                            text: `Analyze this book image.

Return in JSON format:

{
condition: "New / Good / Fair / Poor",
damage: "short description",
condition_percentage: number,
resale_price_percentage: number
}`
                        },
                        {
                            type: "image_url",
                            image_url: {
                                url: imageUrl
                            }
                        }
                    ]
                }
            ]
        });

        const aiText = response.choices[0].message.content;

        let condition = "Unknown";
        let description = aiText;
        let resalePrice = 0;

        if (aiText.toLowerCase().includes("new")) {
            condition = "New";
            resalePrice = originalPrice * 0.8;
        }
        else if (aiText.toLowerCase().includes("good")) {
            condition = "Good";
            resalePrice = originalPrice * 0.6;
        }
        else if (aiText.toLowerCase().includes("fair")) {
            condition = "Fair";
            resalePrice = originalPrice * 0.4;
        }
        else {
            condition = "Poor";
            resalePrice = originalPrice * 0.2;
        }

        res.json({
            success: true,
            condition: condition,
            description: description,
            suggestedPrice: resalePrice
        });

    } catch (error) {

        console.log(error);

        res.json({
            success: false,
            message: "AI analysis failed"
        });

    }
};

exports.uploadBookImage = async (req, res) => {

    try {

        if (!req.file) {
            return res.json({
                success: false,
                message: "Image is required"
            })
        }

        const imageUrl = await uploadImg(req.file.buffer, `bookSwap/${Date.now()}`);

        res.json({
            success: true,
            message: "Image uploaded successfully",
            imageUrl: imageUrl
        })

    } catch (err) {

        console.log(err)

        res.json({
            success: false,
            message: "Image upload failed"
        })
    }

}

exports.generateDescription = async (req, res) => {

    try {

        const { imageUrl, title, author, condition } = req.body;

        if (!imageUrl) {
            return res.json({
                success: false,
                message: "Image URL is required"
            });
        }

        const response = await groq.chat.completions.create({

            model: "meta-llama/llama-4-scout-17b-16e-instruct",

            messages: [
                {
                    role: "user",
                    content: [
                        {
                            type: "text",
                            text: `
                        Analyze the uploaded book image and generate book details.

                        If the book title or author is visible on the cover, extract them.
                        If they are not visible, suggest a reasonable title and author based on the cover.

                        Return the following information:

                        1. Book Title
                        2. Author Name
                        3. Book Type (Novel, Academic, Self-help, Story Book, Programming, etc.)
                        4. Short description (4-5 lines) including:
                        - What the book is about
                        - Who it is useful for
                        - Brief about book content
                        - Mention condition: ${condition}

                        Current values (may be empty):
                        Title: ${title}
                        Author: ${author}

                        Return ONLY JSON in this format:

                        {
                        "title": "",
                        "author": "",
                        "type": "",
                        "description": ""
                        }
                        `
                        },
                        {
                            type: "image_url",
                            image_url: {
                                url: imageUrl
                            }
                        }
                    ]
                }
            ]
        });

        let aiText = response.choices[0].message.content;

        // Remove markdown code blocks like ```json ```
        aiText = aiText.replace(/```json/g, "");
        aiText = aiText.replace(/```/g, "");
        aiText = aiText.trim();

        let parsedData;

        try {

            // 🔹 Extract JSON if extra text exists
            const jsonMatch = aiText.match(/\{[\s\S]*\}/);

            if (!jsonMatch) {
                throw new Error("No JSON found in AI response");
            }

            parsedData = JSON.parse(jsonMatch[0]);

        } catch (parseError) {

            console.log("AI Raw Response:", aiText);

            return res.json({
                success: false,
                message: "AI returned invalid JSON"
            });

        }

        res.json({
            success: true,
            data: parsedData
        });

    } catch (error) {

        console.log("AI Controller Error:", error);

        res.json({
            success: false,
            message: "AI description generation failed"
        });

    }

};